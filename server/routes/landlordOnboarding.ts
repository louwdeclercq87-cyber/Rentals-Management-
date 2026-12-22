import { Router } from 'express';
import { getDb } from '../db.ts';
import { requireRole } from '../middleware.ts';
import type { AuthedRequest } from '../middleware.ts';

export const landlordOnboardingRouter = Router();

export const REQUIRED_LANDLORD_FORMS = [
  {
    form_key: 'letting_mandate',
    form_title: 'Signed Residential Letting & Management Mandate (PPRA)',
    description: 'Authorizes PropPulse SA to market, vet tenants, collect rental into our Section 54 trust account, and manage your property.',
  },
  {
    form_key: 'fica_id_trust',
    form_title: 'Certified South African ID / Trust Resolution (FICA)',
    description: 'Certified copy of owner ID/Passport (and Trust Deed / Company CK resolution if owned by an entity).',
  },
  {
    form_key: 'proof_of_ownership',
    form_title: 'Proof of Property Ownership / Municipal Rates Account',
    description: 'Latest municipal rates & taxes statement or title deed confirming legal ownership of the managed residential property.',
  },
  {
    form_key: 'bank_verification',
    form_title: 'Stamped Bank Account Confirmation Letter',
    description: 'Bank-stamped account verification (< 3 months old) required before monthly rental payouts can be disbursed.',
  },
  {
    form_key: 'tax_vat_confirmation',
    form_title: 'SARS Income Tax & POPIA Consent Form',
    description: 'Tax reference confirmation and signed POPIA data processing authorization for landlord statements and compliance.',
  },
];

// Resolve the exact originating / managing agent responsible for this landlord
function resolveOriginatingAgent(landlordId: number): {
  id: number;
  name: string;
  email: string;
  phone: string;
  branch: string;
  property_id: number | null;
} | null {
  const db = getDb();

  // 1. Primary: agent assigned to this landlord's properties (the agent managing their lead/mandate)
  const fromProp = db.prepare(`
    SELECT ag.id, ag.name, ag.email, ag.phone, ag.branch, p.id AS property_id
    FROM properties p
    JOIN users ag ON ag.id = p.assigned_agent_id AND ag.role = 'agent'
    WHERE p.landlord_id = ?
    ORDER BY p.id ASC
    LIMIT 1
  `).get(landlordId) as { id: number; name: string; email: string; phone: string; branch: string; property_id: number } | undefined;

  if (fromProp) return fromProp;

  // 2. Fallback: first active agent
  const fallback = db.prepare(`
    SELECT id, name, email, phone, branch
    FROM users
    WHERE role = 'agent'
    ORDER BY id ASC
    LIMIT 1
  `).get() as { id: number; name: string; email: string; phone: string; branch: string } | undefined;

  return fallback ? { ...fallback, property_id: null } : null;
}

function ensureLandlordForms(landlordId: number): number | null {
  const db = getDb();
  const agent = resolveOriginatingAgent(landlordId);
  const agentId = agent?.id ?? null;

  const insert = db.prepare(`
    INSERT OR IGNORE INTO landlord_onboarding_forms (landlord_id, assigned_agent_id, form_key, form_title, description, status)
    VALUES (?, ?, ?, ?, ?, 'Pending')
  `);
  for (const f of REQUIRED_LANDLORD_FORMS) {
    insert.run(landlordId, agentId, f.form_key, f.form_title, f.description);
  }

  // Backfill assigned_agent_id if any rows were created before the column existed
  if (agentId) {
    db.prepare('UPDATE landlord_onboarding_forms SET assigned_agent_id = ? WHERE landlord_id = ? AND assigned_agent_id IS NULL').run(agentId, landlordId);
  }

  return agentId;
}

function buildSummary(forms: Array<Record<string, unknown>>) {
  const total = forms.length;
  const submittedCount = forms.filter((f) => f.status === 'Submitted' || f.status === 'Verified').length;
  const verifiedCount = forms.filter((f) => f.status === 'Verified').length;
  const rejectedCount = forms.filter((f) => f.status === 'Rejected').length;
  const pendingCount = forms.filter((f) => f.status === 'Pending').length;
  const allSubmitted = total > 0 && submittedCount >= total;
  const allVerified = total > 0 && verifiedCount >= total;
  return {
    total,
    submittedCount,
    verifiedCount,
    rejectedCount,
    pendingCount,
    allSubmitted,
    allVerified,
    dashboardUnlocked: allVerified,
  };
}

// Landlord: get own required onboarding forms & verification gate status
landlordOnboardingRouter.get('/me', requireRole('landlord'), (req: AuthedRequest, res) => {
  const user = req.currentUser!;
  ensureLandlordForms(user.id);
  const db = getDb();

  const forms = db.prepare(`
    SELECT * FROM landlord_onboarding_forms
    WHERE landlord_id = ?
    ORDER BY id ASC
  `).all(user.id) as Array<Record<string, unknown>>;

  const assignedAgent = resolveOriginatingAgent(user.id);

  res.json({
    forms,
    summary: buildSummary(forms),
    assignedAgent: assignedAgent
      ? {
          id: assignedAgent.id,
          name: assignedAgent.name,
          email: assignedAgent.email,
          phone: assignedAgent.phone,
          branch: assignedAgent.branch,
        }
      : null,
  });
});

// Landlord: submit a required onboarding form -> sent directly to the originating agent for verification & acceptance
landlordOnboardingRouter.post('/me/submit', requireRole('landlord'), (req: AuthedRequest, res) => {
  const user = req.currentUser!;
  const { form_id, file_name, reference_note } = req.body as {
    form_id?: number;
    file_name?: string;
    reference_note?: string;
  };

  if (!form_id) {
    res.status(400).json({ error: 'form_id is required' });
    return;
  }

  const agent = resolveOriginatingAgent(user.id);
  ensureLandlordForms(user.id);
  const db = getDb();
  const existing = db.prepare('SELECT * FROM landlord_onboarding_forms WHERE id = ? AND landlord_id = ?').get(Number(form_id), user.id) as Record<string, unknown> | undefined;
  if (!existing) {
    res.status(404).json({ error: 'Onboarding form not found' });
    return;
  }

  const resolvedFileName =
    String(file_name || '').trim() ||
    `${String(existing.form_key)}_${user.name.toLowerCase().replace(/[^a-z0-9]+/g, '_')}.pdf`;

  db.prepare(`
    UPDATE landlord_onboarding_forms
    SET assigned_agent_id = COALESCE(assigned_agent_id, ?),
        file_name = ?,
        reference_note = ?,
        status = 'Submitted',
        rejection_reason = '',
        submitted_at = datetime('now')
    WHERE id = ? AND landlord_id = ?
  `).run(agent?.id ?? null, resolvedFileName, String(reference_note || '').trim(), Number(form_id), user.id);

  // Audit record in documents vault
  db.prepare(`
    INSERT INTO documents (title, category, property_id, owner_user_id, visibility, file_name, file_size, summary_content)
    VALUES (?, 'Landlord Onboarding FICA', ?, ?, 'both', ?, 'Uploaded', ?)
  `).run(
    `${user.name} — ${String(existing.form_title)}`,
    agent?.property_id ?? null,
    user.id,
    resolvedFileName,
    `Submitted by landlord ${user.name} (${user.email}) and routed to assigned agent ${agent?.name || 'Managing Agent'} for verification & acceptance.`
  );

  // Send direct inbox notification to the originating agent who got the lead
  db.prepare(`
    INSERT INTO messages (
      thread_subject, participant_user_id, sender_user_id, property_id, body,
      is_read_by_agent, is_read_by_participant
    ) VALUES (?, ?, ?, ?, ?, 0, 1)
  `).run(
    `Landlord Verification Submitted — ${user.name}`,
    user.id,
    user.id,
    agent?.property_id ?? null,
    `${user.name} submitted "${String(existing.form_title)}" (${resolvedFileName}) for your verification and acceptance. Open Landlords & Tenants to review and accept.`
  );

  const forms = db.prepare('SELECT * FROM landlord_onboarding_forms WHERE landlord_id = ? ORDER BY id ASC').all(user.id) as Array<Record<string, unknown>>;
  res.json({
    ok: true,
    forms,
    summary: buildSummary(forms),
    routedToAgent: agent ? { id: agent.id, name: agent.name } : null,
  });
});

// Agent (only their own assigned landlords) & Agency Principal (read-only oversight across all landlords)
landlordOnboardingRouter.get('/all', requireRole('agent'), (req: AuthedRequest, res) => {
  const user = req.currentUser!;
  const db = getDb();

  const landlords = (
    user.role === 'agent'
      ? db.prepare(`
          SELECT DISTINCT u.id, u.name, u.email, u.phone, u.entity_name, u.fica_status
          FROM users u
          LEFT JOIN properties p ON p.landlord_id = u.id
          LEFT JOIN landlord_onboarding_forms lof ON lof.landlord_id = u.id
          WHERE u.role = 'landlord'
            AND (p.assigned_agent_id = ? OR lof.assigned_agent_id = ?)
          ORDER BY u.name ASC
        `).all(user.id, user.id)
      : db.prepare(`
          SELECT id, name, email, phone, entity_name, fica_status
          FROM users
          WHERE role = 'landlord' AND agency_id = ?
          ORDER BY name ASC
        `).all(user.agency_id || 1)
  ) as Array<Record<string, unknown>>;

  const items: Array<Record<string, unknown>> = landlords.map((ll) => {
    const llId = Number(ll.id);
    ensureLandlordForms(llId);
    const assignedAgent = resolveOriginatingAgent(llId);
    const forms = db.prepare('SELECT * FROM landlord_onboarding_forms WHERE landlord_id = ? ORDER BY id ASC').all(llId) as Array<Record<string, unknown>>;
    return {
      landlord: ll,
      assignedAgent: assignedAgent ? { id: assignedAgent.id, name: assignedAgent.name, branch: assignedAgent.branch } : null,
      canVerify: user.role === 'agent' && assignedAgent?.id === user.id,
      forms,
      summary: buildSummary(forms),
    };
  });

  res.json({ landlords: items });
});

// STRICTLY the originating / assigned Agent verifies & accepts (or rejects) submitted landlord forms
landlordOnboardingRouter.put('/:formId/review', requireRole('agent'), (req: AuthedRequest, res) => {
  const user = req.currentUser!;
  const formId = Number(req.params.formId);
  const { status, rejection_reason } = req.body as {
    status?: 'Verified' | 'Rejected';
    rejection_reason?: string;
  };

  if (status !== 'Verified' && status !== 'Rejected') {
    res.status(400).json({ error: "Status must be 'Verified' or 'Rejected'" });
    return;
  }

  const db = getDb();
  const form = db.prepare('SELECT * FROM landlord_onboarding_forms WHERE id = ?').get(formId) as Record<string, unknown> | undefined;
  if (!form) {
    res.status(404).json({ error: 'Landlord onboarding form not found' });
    return;
  }

  const landlordId = Number(form.landlord_id);
  const assignedAgent = resolveOriginatingAgent(landlordId);
  const targetAgentId = form.assigned_agent_id ? Number(form.assigned_agent_id) : assignedAgent?.id ?? null;

  if (user.role !== 'agent' || targetAgentId !== user.id) {
    res.status(403).json({
      error: `Only the assigned agent (${assignedAgent?.name || 'Managing Agent'}) who brought in this landlord can verify and accept their forms.`,
    });
    return;
  }

  if (status === 'Verified') {
    db.prepare(`
      UPDATE landlord_onboarding_forms
      SET status = 'Verified',
          verified_by_name = ?,
          rejection_reason = '',
          verified_at = datetime('now')
      WHERE id = ?
    `).run(user.name, formId);
  } else {
    db.prepare(`
      UPDATE landlord_onboarding_forms
      SET status = 'Rejected',
          verified_by_name = ?,
          rejection_reason = ?,
          verified_at = ''
      WHERE id = ?
    `).run(user.name, String(rejection_reason || 'Please re-upload a clear, certified copy.').trim(), formId);
  }

  const forms = db.prepare('SELECT * FROM landlord_onboarding_forms WHERE landlord_id = ? ORDER BY id ASC').all(landlordId) as Array<Record<string, unknown>>;
  const summary = buildSummary(forms);
  if (summary.allVerified) {
    db.prepare("UPDATE users SET fica_status = 'Verified' WHERE id = ?").run(landlordId);
    db.prepare(`
      INSERT INTO messages (
        thread_subject, participant_user_id, sender_user_id, property_id, body,
        is_read_by_agent, is_read_by_participant
      ) VALUES (?, ?, ?, ?, ?, 1, 0)
    `).run(
      'Landlord Verification Accepted — Dashboard Unlocked',
      landlordId,
      user.id,
      assignedAgent?.property_id ?? null,
      `All 5 required onboarding forms have been verified and accepted by ${user.name}. Your PropPulse SA Landlord Dashboard is now unlocked!`
    );
  }

  res.json({ ok: true, summary });
});

// STRICTLY the originating / assigned Agent verifies & accepts all submitted forms for their landlord
landlordOnboardingRouter.post('/landlord/:landlordId/verify-all-submitted', requireRole('agent'), (req: AuthedRequest, res) => {
  const user = req.currentUser!;
  const landlordId = Number(req.params.landlordId);
  const db = getDb();

  const assignedAgent = resolveOriginatingAgent(landlordId);
  if (user.role !== 'agent' || assignedAgent?.id !== user.id) {
    res.status(403).json({
      error: `Only the assigned agent (${assignedAgent?.name || 'Managing Agent'}) can verify and accept this landlord's forms.`,
    });
    return;
  }

  const upd = db.prepare(`
    UPDATE landlord_onboarding_forms
    SET status = 'Verified',
        verified_by_name = ?,
        rejection_reason = '',
        verified_at = datetime('now')
    WHERE landlord_id = ? AND status = 'Submitted'
  `).run(user.name, landlordId);

  const forms = db.prepare('SELECT * FROM landlord_onboarding_forms WHERE landlord_id = ? ORDER BY id ASC').all(landlordId) as Array<Record<string, unknown>>;
  const summary = buildSummary(forms);
  if (summary.allVerified) {
    db.prepare("UPDATE users SET fica_status = 'Verified' WHERE id = ?").run(landlordId);
    db.prepare(`
      INSERT INTO messages (
        thread_subject, participant_user_id, sender_user_id, property_id, body,
        is_read_by_agent, is_read_by_participant
      ) VALUES (?, ?, ?, ?, ?, 1, 0)
    `).run(
      'Landlord Verification Accepted — Dashboard Unlocked',
      landlordId,
      user.id,
      assignedAgent?.property_id ?? null,
      `All 5 required onboarding forms have been verified and accepted by ${user.name}. Your PropPulse SA Landlord Dashboard is now unlocked!`
    );
  }

  res.json({ ok: true, verifiedNow: Number(upd.changes), summary });
});
