import { Router } from 'express';
import { getDb } from '../db.ts';
import { requireRole } from '../middleware.ts';
import type { AuthedRequest } from '../middleware.ts';

export const tenantOnboardingRouter = Router();

export const REQUIRED_TENANT_FORMS = [
  {
    form_key: 'fica_id_passport',
    form_title: 'Certified South African ID / Passport (FICA)',
    description: 'Certified copy of your SA ID or valid passport & residency permit for FICA tenant verification.',
  },
  {
    form_key: 'proof_of_income',
    form_title: 'Latest 3 Months Payslips & Employment Letter',
    description: 'Most recent 3 months payslips and employer confirmation letter verifying monthly net income.',
  },
  {
    form_key: 'bank_statements',
    form_title: '3 Months Bank-Stamped Statements',
    description: 'Official bank-stamped statements (< 3 months old) confirming salary deposits and affordability.',
  },
  {
    form_key: 'signed_lease_agreement',
    form_title: 'Signed Residential Lease & House Rules',
    description: 'Countersigned residential lease agreement, deposit schedule, and body corporate / estate conduct rules.',
  },
  {
    form_key: 'popia_credit_consent',
    form_title: 'TPN Credit Check & POPIA Consent Form',
    description: 'Signed authorization for TPN credit/rental bureau vetting and POPIA personal data processing.',
  },
];

// Resolve the exact originating / managing agent responsible for this tenant
function resolveOriginatingAgentForTenant(tenantId: number): {
  id: number;
  name: string;
  email: string;
  phone: string;
  branch: string;
  property_id: number | null;
} | null {
  const db = getDb();

  // 1. Primary: agent assigned to the tenant's leased residential property
  const fromLease = db.prepare(`
    SELECT ag.id, ag.name, ag.email, ag.phone, ag.branch, p.id AS property_id
    FROM leases l
    JOIN units un ON un.id = l.unit_id
    JOIN properties p ON p.id = un.property_id
    JOIN users ag ON ag.id = p.assigned_agent_id AND ag.role = 'agent'
    WHERE l.tenant_id = ?
    ORDER BY CASE WHEN l.status != 'Ended' THEN 0 ELSE 1 END, l.id DESC
    LIMIT 1
  `).get(tenantId) as { id: number; name: string; email: string; phone: string; branch: string; property_id: number } | undefined;

  if (fromLease) return fromLease;

  // 2. Secondary: agent assigned to a property matching the tenant's application email
  const tenantRow = db.prepare('SELECT email FROM users WHERE id = ?').get(tenantId) as { email: string } | undefined;
  if (tenantRow?.email) {
    const fromApp = db.prepare(`
      SELECT ag.id, ag.name, ag.email, ag.phone, ag.branch, p.id AS property_id
      FROM applications a
      JOIN units un ON un.id = a.unit_id
      JOIN properties p ON p.id = un.property_id
      JOIN users ag ON ag.id = p.assigned_agent_id AND ag.role = 'agent'
      WHERE LOWER(a.applicant_email) = LOWER(?)
      ORDER BY a.id DESC
      LIMIT 1
    `).get(tenantRow.email) as { id: number; name: string; email: string; phone: string; branch: string; property_id: number } | undefined;
    if (fromApp) return fromApp;
  }

  // 3. Fallback: first active agent
  const fallback = db.prepare(`
    SELECT id, name, email, phone, branch
    FROM users
    WHERE role = 'agent'
    ORDER BY id ASC
    LIMIT 1
  `).get() as { id: number; name: string; email: string; phone: string; branch: string } | undefined;

  return fallback ? { ...fallback, property_id: null } : null;
}

function ensureTenantForms(tenantId: number): number | null {
  const db = getDb();
  const agent = resolveOriginatingAgentForTenant(tenantId);
  const agentId = agent?.id ?? null;

  const insert = db.prepare(`
    INSERT OR IGNORE INTO tenant_onboarding_forms (tenant_id, assigned_agent_id, form_key, form_title, description, status)
    VALUES (?, ?, ?, ?, ?, 'Pending')
  `);
  for (const f of REQUIRED_TENANT_FORMS) {
    insert.run(tenantId, agentId, f.form_key, f.form_title, f.description);
  }

  if (agentId) {
    db.prepare('UPDATE tenant_onboarding_forms SET assigned_agent_id = ? WHERE tenant_id = ? AND assigned_agent_id IS NULL').run(agentId, tenantId);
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

// Tenant: get own required onboarding forms & verification gate status
tenantOnboardingRouter.get('/me', requireRole('tenant'), (req: AuthedRequest, res) => {
  const user = req.currentUser!;
  ensureTenantForms(user.id);
  const db = getDb();

  const forms = db.prepare(`
    SELECT * FROM tenant_onboarding_forms
    WHERE tenant_id = ?
    ORDER BY id ASC
  `).all(user.id) as Array<Record<string, unknown>>;

  const assignedAgent = resolveOriginatingAgentForTenant(user.id);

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

// Tenant: submit a required onboarding form -> routed strictly to their assigned managing agent
tenantOnboardingRouter.post('/me/submit', requireRole('tenant'), (req: AuthedRequest, res) => {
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

  const agent = resolveOriginatingAgentForTenant(user.id);
  ensureTenantForms(user.id);
  const db = getDb();
  const existing = db.prepare('SELECT * FROM tenant_onboarding_forms WHERE id = ? AND tenant_id = ?').get(Number(form_id), user.id) as Record<string, unknown> | undefined;
  if (!existing) {
    res.status(404).json({ error: 'Onboarding form not found' });
    return;
  }

  const cleanFile = (file_name || '').trim() || `${String(existing.form_key)}_${user.name.replace(/\s+/g, '_')}.pdf`;
  const cleanNote = (reference_note || '').trim();
  const agentId = agent?.id ?? (existing.assigned_agent_id ? Number(existing.assigned_agent_id) : null);

  db.prepare(`
    UPDATE tenant_onboarding_forms
    SET assigned_agent_id = ?,
        file_name = ?,
        reference_note = ?,
        status = 'Submitted',
        rejection_reason = '',
        submitted_at = datetime('now')
    WHERE id = ?
  `).run(agentId, cleanFile, cleanNote, Number(form_id));

  // Record audit document in Documents vault
  db.prepare(`
    INSERT INTO documents (title, category, property_id, owner_user_id, visibility, file_name, file_size, summary_content)
    VALUES (?, 'Tenant Onboarding & FICA', ?, ?, 'both', ?, 'Uploaded', ?)
  `).run(
    `${user.name} — ${String(existing.form_title)}`,
    agent?.property_id ?? null,
    user.id,
    cleanFile,
    `Tenant Onboarding Submission by ${user.name} (${user.email}) — Routed to Managing Agent ${agent?.name || 'Assigned Agent'}. File: ${cleanFile}${cleanNote ? ` • Note: ${cleanNote}` : ''}`
  );

  // Notify the originating agent directly in their inbox so they review, verify & accept
  if (agent) {
    db.prepare(`
      INSERT INTO messages (
        thread_subject, participant_user_id, sender_user_id, property_id, body,
        is_read_by_agent, is_read_by_participant
      ) VALUES (?, ?, ?, ?, ?, 0, 1)
    `).run(
      `Tenant Verification Submitted — ${user.name}`,
      user.id,
      user.id,
      agent.property_id ?? null,
      `${user.name} submitted "${String(existing.form_title)}" (${cleanFile}) for your verification and acceptance.${cleanNote ? ` Note: ${cleanNote}.` : ''} Open Landlords & Tenants → Tenants to review and accept.`
    );
  }

  const forms = db.prepare('SELECT * FROM tenant_onboarding_forms WHERE tenant_id = ? ORDER BY id ASC').all(user.id) as Array<Record<string, unknown>>;
  res.json({
    ok: true,
    forms,
    summary: buildSummary(forms),
    routedToAgent: agent ? { id: agent.id, name: agent.name, email: agent.email, branch: agent.branch } : null,
  });
});

// Agent / Agency: list tenants and their onboarding form verification status
// Agents ONLY see tenants assigned to them (with canVerify: true); Agency sees read-only overview (canVerify: false).
tenantOnboardingRouter.get('/all', requireRole('agent', 'agency'), (req: AuthedRequest, res) => {
  const user = req.currentUser!;
  const db = getDb();

  let tenants: Array<Record<string, unknown>>;
  if (user.role === 'agent') {
    tenants = db.prepare(`
      SELECT DISTINCT u.id, u.name, u.email, u.phone, u.fica_status, u.avatar_initials,
             u.employer_or_business, u.monthly_net_income
      FROM users u
      WHERE u.role = 'tenant'
        AND (
          EXISTS (
            SELECT 1 FROM leases l
            JOIN units un ON un.id = l.unit_id
            JOIN properties p ON p.id = un.property_id
            WHERE l.tenant_id = u.id AND p.assigned_agent_id = ?
          )
          OR EXISTS (
            SELECT 1 FROM tenant_onboarding_forms tof
            WHERE tof.tenant_id = u.id AND tof.assigned_agent_id = ?
          )
        )
      ORDER BY u.id ASC
    `).all(user.id, user.id) as Array<Record<string, unknown>>;
  } else {
    tenants = db.prepare(`
      SELECT id, name, email, phone, fica_status, avatar_initials, employer_or_business, monthly_net_income
      FROM users
      WHERE role = 'tenant' AND agency_id = ?
      ORDER BY id ASC
    `).all(user.agency_id || 1) as Array<Record<string, unknown>>;
  }

  const items = tenants.map((t) => {
    const tId = Number(t.id);
    ensureTenantForms(tId);
    const assignedAgent = resolveOriginatingAgentForTenant(tId);
    const forms = db.prepare('SELECT * FROM tenant_onboarding_forms WHERE tenant_id = ? ORDER BY id ASC').all(tId) as Array<Record<string, unknown>>;
    const leaseInfo = db.prepare(`
      SELECT p.name || ' — ' || un.unit_number AS unit_label
      FROM leases l
      JOIN units un ON un.id = l.unit_id
      JOIN properties p ON p.id = un.property_id
      WHERE l.tenant_id = ?
      ORDER BY CASE WHEN l.status != 'Ended' THEN 0 ELSE 1 END, l.id DESC
      LIMIT 1
    `).get(tId) as { unit_label: string } | undefined;

    return {
      tenant: { ...t, unit_label: leaseInfo?.unit_label || 'Prospective / Assigned Tenant' },
      assignedAgent: assignedAgent ? { id: assignedAgent.id, name: assignedAgent.name, email: assignedAgent.email, branch: assignedAgent.branch } : null,
      canVerify: user.role === 'agent' && assignedAgent?.id === user.id,
      forms,
      summary: buildSummary(forms),
    };
  });

  res.json({ tenants: items });
});

// STRICTLY Assigned Agent ONLY: verify & accept or reject a tenant onboarding form
tenantOnboardingRouter.put('/:formId/review', requireRole('agent', 'agency'), (req: AuthedRequest, res) => {
  const user = req.currentUser!;
  const formId = Number(req.params.formId);
  const { decision, rejection_reason } = req.body as {
    decision?: 'Verified' | 'Rejected';
    rejection_reason?: string;
  };

  if (decision !== 'Verified' && decision !== 'Rejected') {
    res.status(400).json({ error: 'decision must be "Verified" or "Rejected"' });
    return;
  }

  const db = getDb();
  const existing = db.prepare('SELECT * FROM tenant_onboarding_forms WHERE id = ?').get(formId) as Record<string, unknown> | undefined;
  if (!existing) {
    res.status(404).json({ error: 'Onboarding form not found' });
    return;
  }

  const tenantId = Number(existing.tenant_id);
  const assignedAgent = resolveOriginatingAgentForTenant(tenantId);

  if (user.role !== 'agent' || !assignedAgent || assignedAgent.id !== user.id) {
    res.status(403).json({
      error: `Only the assigned managing agent (${assignedAgent?.name || 'Originating Agent'}) can verify and accept this tenant's forms.`,
    });
    return;
  }

  if (decision === 'Verified') {
    db.prepare(`
      UPDATE tenant_onboarding_forms
      SET status = 'Verified',
          verified_by_name = ?,
          verified_at = datetime('now'),
          rejection_reason = ''
      WHERE id = ?
    `).run(user.name, formId);
  } else {
    db.prepare(`
      UPDATE tenant_onboarding_forms
      SET status = 'Rejected',
          verified_by_name = ?,
          verified_at = datetime('now'),
          rejection_reason = ?
      WHERE id = ?
    `).run(user.name, (rejection_reason || 'Document incomplete or illegible — please re-upload.').trim(), formId);
  }

  const forms = db.prepare('SELECT * FROM tenant_onboarding_forms WHERE tenant_id = ? ORDER BY id ASC').all(tenantId) as Array<Record<string, unknown>>;
  const summary = buildSummary(forms);

  if (summary.allVerified) {
    db.prepare("UPDATE users SET fica_status = 'Verified' WHERE id = ?").run(tenantId);
    db.prepare(`
      INSERT INTO messages (
        thread_subject, participant_user_id, sender_user_id, property_id, body,
        is_read_by_agent, is_read_by_participant
      ) VALUES (?, ?, ?, ?, ?, 1, 0)
    `).run(
      'Tenant Onboarding Complete — Dashboard Unlocked',
      tenantId,
      user.id,
      assignedAgent.property_id ?? null,
      `Your managing agent (${user.name}) has verified and accepted all 5 mandatory onboarding & FICA forms. Your Tenant Portal Dashboard is now fully unlocked!`
    );
  }

  res.json({ ok: true, forms, summary });
});

// STRICTLY Assigned Agent ONLY: verify & accept all submitted forms for a tenant in one click
tenantOnboardingRouter.post('/tenant/:tenantId/verify-all-submitted', requireRole('agent', 'agency'), (req: AuthedRequest, res) => {
  const user = req.currentUser!;
  const tenantId = Number(req.params.tenantId);
  const db = getDb();
  ensureTenantForms(tenantId);

  const assignedAgent = resolveOriginatingAgentForTenant(tenantId);
  if (user.role !== 'agent' || !assignedAgent || assignedAgent.id !== user.id) {
    res.status(403).json({
      error: `Only the assigned managing agent (${assignedAgent?.name || 'Originating Agent'}) can verify and accept this tenant's forms.`,
    });
    return;
  }

  const info = db.prepare(`
    UPDATE tenant_onboarding_forms
    SET status = 'Verified',
        verified_by_name = ?,
        verified_at = datetime('now'),
        rejection_reason = ''
    WHERE tenant_id = ? AND status = 'Submitted'
  `).run(user.name, tenantId);

  const forms = db.prepare('SELECT * FROM tenant_onboarding_forms WHERE tenant_id = ? ORDER BY id ASC').all(tenantId) as Array<Record<string, unknown>>;
  const summary = buildSummary(forms);

  if (summary.allVerified) {
    db.prepare("UPDATE users SET fica_status = 'Verified' WHERE id = ?").run(tenantId);
    db.prepare(`
      INSERT INTO messages (
        thread_subject, participant_user_id, sender_user_id, property_id, body,
        is_read_by_agent, is_read_by_participant
      ) VALUES (?, ?, ?, ?, ?, 1, 0)
    `).run(
      'Tenant Onboarding Complete — Dashboard Unlocked',
      tenantId,
      user.id,
      assignedAgent.property_id ?? null,
      `Your managing agent (${user.name}) has verified and accepted all 5 mandatory onboarding & FICA forms. Your Tenant Portal Dashboard is now fully unlocked!`
    );
  }

  res.json({ ok: true, verifiedNow: Number(info.changes), forms, summary });
});
