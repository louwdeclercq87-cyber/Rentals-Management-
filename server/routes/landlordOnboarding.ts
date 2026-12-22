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

function ensureLandlordForms(landlordId: number): void {
  const db = getDb();
  const insert = db.prepare(`
    INSERT OR IGNORE INTO landlord_onboarding_forms (landlord_id, form_key, form_title, description, status)
    VALUES (?, ?, ?, ?, 'Pending')
  `);
  for (const f of REQUIRED_LANDLORD_FORMS) {
    insert.run(landlordId, f.form_key, f.form_title, f.description);
  }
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

  const assignedAgent = db.prepare(`
    SELECT DISTINCT ag.name, ag.email, ag.phone, ag.branch
    FROM properties p
    JOIN users ag ON ag.id = p.assigned_agent_id
    WHERE p.landlord_id = ?
    LIMIT 1
  `).get(user.id) as Record<string, unknown> | undefined;

  res.json({
    forms,
    summary: buildSummary(forms),
    assignedAgent: assignedAgent || null,
  });
});

// Landlord: submit a required onboarding form (moves status -> 'Submitted', awaiting verification)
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
    SET file_name = ?,
        reference_note = ?,
        status = 'Submitted',
        rejection_reason = '',
        submitted_at = datetime('now')
    WHERE id = ? AND landlord_id = ?
  `).run(resolvedFileName, String(reference_note || '').trim(), Number(form_id), user.id);

  // Also record in documents vault for audit trail
  db.prepare(`
    INSERT INTO documents (title, category, owner_user_id, visibility, file_name, file_size, summary_content)
    VALUES (?, 'Landlord Onboarding FICA', ?, 'both', ?, 'Uploaded', ?)
  `).run(
    `${user.name} — ${String(existing.form_title)}`,
    user.id,
    resolvedFileName,
    `Submitted by landlord ${user.name} (${user.email}) for verification.`
  );

  const forms = db.prepare('SELECT * FROM landlord_onboarding_forms WHERE landlord_id = ? ORDER BY id ASC').all(user.id) as Array<Record<string, unknown>>;
  res.json({ ok: true, forms, summary: buildSummary(forms) });
});

// Agent & Agency Principal: view landlords' onboarding forms for verification
landlordOnboardingRouter.get('/all', requireRole('agent'), (req: AuthedRequest, res) => {
  const user = req.currentUser!;
  const db = getDb();

  const landlords = (
    user.role === 'agent'
      ? db.prepare(`
          SELECT DISTINCT u.id, u.name, u.email, u.phone, u.entity_name, u.fica_status
          FROM users u
          JOIN properties p ON p.landlord_id = u.id
          WHERE u.role = 'landlord' AND p.assigned_agent_id = ?
          ORDER BY u.name ASC
        `).all(user.id)
      : db.prepare(`
          SELECT id, name, email, phone, entity_name, fica_status
          FROM users
          WHERE role = 'landlord'
          ORDER BY name ASC
        `).all()
  ) as Array<Record<string, unknown>>;

  const items: Array<Record<string, unknown>> = landlords.map((ll) => {
    const llId = Number(ll.id);
    ensureLandlordForms(llId);
    const forms = db.prepare('SELECT * FROM landlord_onboarding_forms WHERE landlord_id = ? ORDER BY id ASC').all(llId) as Array<Record<string, unknown>>;
    return {
      landlord: ll,
      forms,
      summary: buildSummary(forms),
    };
  });

  res.json({ landlords: items });
});

// Agent & Agency Principal: verify or reject a submitted landlord onboarding form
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
  if (user.role === 'agent') {
    const owns = db.prepare('SELECT 1 FROM properties WHERE landlord_id = ? AND assigned_agent_id = ? LIMIT 1').get(landlordId, user.id);
    if (!owns) {
      res.status(403).json({ error: 'You do not manage properties for this landlord' });
      return;
    }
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
  }

  res.json({ ok: true, summary });
});

// Agent & Agency Principal: verify all submitted forms for a landlord in one click
landlordOnboardingRouter.post('/landlord/:landlordId/verify-all-submitted', requireRole('agent'), (req: AuthedRequest, res) => {
  const user = req.currentUser!;
  const landlordId = Number(req.params.landlordId);
  const db = getDb();

  if (user.role === 'agent') {
    const owns = db.prepare('SELECT 1 FROM properties WHERE landlord_id = ? AND assigned_agent_id = ? LIMIT 1').get(landlordId, user.id);
    if (!owns) {
      res.status(403).json({ error: 'You do not manage properties for this landlord' });
      return;
    }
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
  }

  res.json({ ok: true, verifiedNow: Number(upd.changes), summary });
});
