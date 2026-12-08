import { Router } from 'express';
import type { DatabaseSync } from 'node:sqlite';
import { getDb } from '../db.ts';
import { requireRole } from '../middleware.ts';
import type { AuthedRequest } from '../middleware.ts';

// Creating an application holds a vacant unit as "Under Application".
// Declining the last live application has to give that unit back, or it
// stays off the market: the properties screen cannot change unit status.
function releaseUnitIfNoLiveApplication(db: DatabaseSync, applicationId: number): void {
  const row = db.prepare('SELECT unit_id FROM applications WHERE id = ?').get(applicationId) as { unit_id: number } | undefined;
  if (!row) return;

  db.prepare(`
    UPDATE units
    SET status = 'Vacant'
    WHERE id = ?
      AND status = 'Under Application'
      AND NOT EXISTS (
        SELECT 1 FROM applications
        WHERE unit_id = units.id AND stage != 'Declined'
      )
      AND NOT EXISTS (
        SELECT 1 FROM leases
        WHERE unit_id = units.id AND status != 'Ended'
      )
  `).run(row.unit_id);
}

export const applicationsRouter = Router();

applicationsRouter.get('/', requireRole('agent', 'landlord'), (req: AuthedRequest, res) => {
  const user = req.currentUser!;
  const db = getDb();

  const whereClause = user.role === 'landlord' ? 'WHERE p.landlord_id = ?' : '';
  const sql = `
    SELECT a.*,
           un.unit_number, un.unit_type, un.market_rent, un.deposit_required,
           p.id AS property_id, p.name AS property_name, p.suburb, p.city,
           ld.name AS landlord_name,
           pv.status AS viewing_status,
           pv.interest_level AS viewing_interest_level,
           pv.feedback AS viewing_feedback,
           pv.agent_name AS viewing_agent_name,
           pv.viewing_date AS linked_viewing_date
    FROM applications a
    JOIN units un ON un.id = a.unit_id
    JOIN properties p ON p.id = un.property_id
    JOIN users ld ON ld.id = p.landlord_id
    LEFT JOIN property_viewings pv ON pv.id = a.viewing_id
    ${whereClause}
    ORDER BY a.created_at DESC
  `;

  const rows = user.role === 'landlord' ? db.prepare(sql).all(user.id) : db.prepare(sql).all();
  res.json({ applications: rows });
});

applicationsRouter.post('/', requireRole('agent'), (req: AuthedRequest, res) => {
  const {
    unit_id, lead_id, viewing_id, create_calendar_viewing,
    applicant_name, applicant_email, applicant_phone, id_number,
    employer_name, net_monthly_income, credit_score, fica_complete,
    viewing_date, desired_move_in, proposed_lease_months, stage, agent_notes,
  } = req.body as Record<string, unknown>;

  if (!unit_id || !applicant_name || !applicant_email) {
    res.status(400).json({ error: 'Unit, applicant name, and email are required' });
    return;
  }

  const db = getDb();
  let resolvedViewingId = viewing_id ? Number(viewing_id) : null;
  let resolvedLeadId = lead_id ? Number(lead_id) : null;
  let resolvedViewingDate = String(viewing_date || '');

  if (resolvedViewingId) {
    const pv = db.prepare('SELECT id, lead_id, viewing_date FROM property_viewings WHERE id = ?').get(resolvedViewingId) as { id: number; lead_id: number | null; viewing_date: string } | undefined;
    if (pv) {
      if (!resolvedLeadId && pv.lead_id) resolvedLeadId = pv.lead_id;
      if (!resolvedViewingDate) resolvedViewingDate = pv.viewing_date;
    } else {
      resolvedViewingId = null;
    }
  }

  const result = db.prepare(`
    INSERT INTO applications (
      unit_id, lead_id, viewing_id, applicant_name, applicant_email, applicant_phone, id_number,
      employer_name, net_monthly_income, credit_score, fica_complete,
      viewing_date, desired_move_in, proposed_lease_months, stage, agent_notes
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    Number(unit_id),
    resolvedLeadId,
    resolvedViewingId,
    String(applicant_name),
    String(applicant_email),
    String(applicant_phone || ''),
    String(id_number || ''),
    String(employer_name || ''),
    Number(net_monthly_income || 0),
    Number(credit_score || 660),
    fica_complete ? 1 : 0,
    resolvedViewingDate,
    String(desired_move_in || '2027-01-01'),
    Number(proposed_lease_months || 12),
    String(stage || 'New Inquiry'),
    String(agent_notes || '')
  );

  const appId = Number(result.lastInsertRowid);

  if (resolvedViewingId) {
    db.prepare('UPDATE property_viewings SET application_id = ? WHERE id = ?').run(appId, resolvedViewingId);
    if (resolvedLeadId) {
      db.prepare("UPDATE leads SET status = 'Converted' WHERE id = ?").run(resolvedLeadId);
    }
  } else if (resolvedViewingDate && create_calendar_viewing !== false) {
    const unitRow = db.prepare('SELECT property_id FROM units WHERE id = ?').get(Number(unit_id)) as { property_id: number } | undefined;
    if (unitRow) {
      const pvRes = db.prepare(`
        INSERT INTO property_viewings (
          lead_id, prospect_name, prospect_phone, prospect_email, prospect_source,
          property_id, unit_id, agent_name, viewing_date, status, interest_level, feedback, application_id
        ) VALUES (?, ?, ?, ?, 'Application Pipeline', ?, ?, ?, ?, 'Scheduled', 'Warm', ?, ?)
      `).run(
        resolvedLeadId,
        String(applicant_name),
        String(applicant_phone || ''),
        String(applicant_email),
        unitRow.property_id,
        Number(unit_id),
        req.currentUser!.name,
        resolvedViewingDate,
        String(agent_notes || 'Scheduled via Rental Application.'),
        appId
      );
      resolvedViewingId = Number(pvRes.lastInsertRowid);
      db.prepare('UPDATE applications SET viewing_id = ? WHERE id = ?').run(resolvedViewingId, appId);
    }
  }

  db.prepare("UPDATE units SET status = 'Under Application' WHERE id = ? AND status = 'Vacant'").run(Number(unit_id));

  res.status(201).json({ id: appId, viewingId: resolvedViewingId });
});

applicationsRouter.post('/:id/schedule-viewing', requireRole('agent'), (req: AuthedRequest, res) => {
  const appId = Number(req.params.id);
  const { viewing_date, feedback, follow_up_action } = req.body as {
    viewing_date?: string;
    feedback?: string;
    follow_up_action?: string;
  };

  if (!viewing_date || !viewing_date.trim()) {
    res.status(400).json({ error: 'Viewing date & time is required' });
    return;
  }

  const db = getDb();
  const appRow = db.prepare(`
    SELECT a.*, un.property_id
    FROM applications a
    JOIN units un ON un.id = a.unit_id
    WHERE a.id = ?
  `).get(appId) as Record<string, unknown> | undefined;

  if (!appRow) {
    res.status(404).json({ error: 'Application not found' });
    return;
  }

  const pvRes = db.prepare(`
    INSERT INTO property_viewings (
      lead_id, prospect_name, prospect_phone, prospect_email, prospect_source,
      property_id, unit_id, agent_name, viewing_date, status, interest_level,
      feedback, follow_up_action, application_id
    ) VALUES (?, ?, ?, ?, 'Application Pipeline', ?, ?, ?, ?, 'Scheduled', 'Warm', ?, ?, ?)
  `).run(
    appRow.lead_id ? Number(appRow.lead_id) : null,
    String(appRow.applicant_name),
    String(appRow.applicant_phone || ''),
    String(appRow.applicant_email || ''),
    Number(appRow.property_id),
    Number(appRow.unit_id),
    req.currentUser!.name,
    viewing_date.trim(),
    String(feedback || 'Viewing scheduled from Applications pipeline.'),
    String(follow_up_action || 'Complete viewing & progress FICA/TPN screening'),
    appId
  );

  const viewingId = Number(pvRes.lastInsertRowid);
  const nextStage = appRow.stage === 'New Inquiry' ? 'Viewing Scheduled' : String(appRow.stage);

  db.prepare(`
    UPDATE applications
    SET viewing_id = ?,
        viewing_date = ?,
        stage = ?
    WHERE id = ?
  `).run(viewingId, viewing_date.trim(), nextStage, appId);

  res.status(201).json({ ok: true, viewingId, stage: nextStage });
});

applicationsRouter.put('/:id', requireRole('agent', 'landlord'), (req: AuthedRequest, res) => {
  const id = Number(req.params.id);
  const user = req.currentUser!;
  const {
    stage, credit_score, fica_complete, viewing_date, agent_notes, landlord_recommendation,
  } = req.body as Record<string, unknown>;

  const db = getDb();

  if (user.role === 'landlord') {
    const rec = String(landlord_recommendation || 'Approved by Landlord');
    const nextStage = stage === 'Approved' || stage === 'Declined' ? String(stage) : null;
    db.prepare(`
      UPDATE applications
      SET landlord_recommendation = ?,
          stage = COALESCE(?, stage)
      WHERE id = ?
    `).run(rec, nextStage, id);
    releaseUnitIfNoLiveApplication(db, id);
    res.json({ ok: true });
    return;
  }

  db.prepare(`
    UPDATE applications
    SET stage = COALESCE(?, stage),
        credit_score = COALESCE(?, credit_score),
        fica_complete = COALESCE(?, fica_complete),
        viewing_date = COALESCE(?, viewing_date),
        agent_notes = COALESCE(?, agent_notes),
        landlord_recommendation = COALESCE(?, landlord_recommendation)
    WHERE id = ?
  `).run(
    stage !== undefined ? String(stage) : null,
    credit_score !== undefined ? Number(credit_score) : null,
    fica_complete !== undefined ? (fica_complete ? 1 : 0) : null,
    viewing_date !== undefined ? String(viewing_date) : null,
    agent_notes !== undefined ? String(agent_notes) : null,
    landlord_recommendation !== undefined ? String(landlord_recommendation) : null,
    id
  );
  releaseUnitIfNoLiveApplication(db, id);

  res.json({ ok: true });
});

applicationsRouter.post('/:id/onboard', requireRole('agent'), (req: AuthedRequest, res) => {
  const appId = Number(req.params.id);
  const db = getDb();

  const appRow = db.prepare(`
    SELECT a.*, un.property_id, un.market_rent, un.deposit_required, un.unit_number, p.landlord_id, p.name AS property_name
    FROM applications a
    JOIN units un ON un.id = a.unit_id
    JOIN properties p ON p.id = un.property_id
    WHERE a.id = ?
  `).get(appId) as Record<string, unknown> | undefined;

  if (!appRow) {
    res.status(404).json({ error: 'Application not found' });
    return;
  }

  const existingUser = db.prepare('SELECT id FROM users WHERE LOWER(email) = LOWER(?)').get(String(appRow.applicant_email)) as { id: number } | undefined;
  let tenantId: number;

  if (existingUser) {
    tenantId = existingUser.id;
  } else {
    const parts = String(appRow.applicant_name).trim().split(/\s+/);
    const initials = parts.map((p) => p[0] || '').join('').slice(0, 2).toUpperCase() || 'TN';
    const created = db.prepare(`
      INSERT INTO users (
        role, name, email, password, phone, id_or_reg_number, fica_status, avatar_initials,
        employer_or_business, monthly_net_income
      ) VALUES ('tenant', ?, ?, 'demo123', ?, ?, 'Verified', ?, ?, ?)
    `).run(
      String(appRow.applicant_name),
      String(appRow.applicant_email),
      String(appRow.applicant_phone || ''),
      String(appRow.id_number || ''),
      initials,
      String(appRow.employer_name || ''),
      Number(appRow.net_monthly_income || 0)
    );
    tenantId = Number(created.lastInsertRowid);
  }

  const startDate = String(appRow.desired_move_in || '2027-01-01');
  const months = Number(appRow.proposed_lease_months || 12);
  const startDt = new Date(`${startDate}T00:00:00Z`);
  startDt.setUTCMonth(startDt.getUTCMonth() + months);
  startDt.setUTCDate(startDt.getUTCDate() - 1);
  const endDate = startDt.toISOString().slice(0, 10);

  const leaseCode = `LSE-${startDate.slice(0, 4)}-${appId}${Math.floor(10 + Math.random() * 89)}`;
  const trustRef = `PP-TR-${appId}-${String(appRow.unit_number).replace(/\s+/g, '')}`;
  const monthlyRent = Number(appRow.market_rent);
  const deposit = Number(appRow.deposit_required);

  const leaseRes = db.prepare(`
    INSERT INTO leases (
      lease_code, unit_id, tenant_id, landlord_id, lease_type, start_date, end_date,
      monthly_rent, escalation_pct, due_day, deposit_principal, deposit_interest_rate,
      deposit_interest_accrued, trust_account_ref, status, special_conditions
    ) VALUES (?, ?, ?, ?, 'Fixed Term (CPA)', ?, ?, ?, 8.0, 1, ?, 6.25, 0, ?, 'Active', 'Onboarded via PropPulse Application Pipeline.')
  `).run(
    leaseCode,
    Number(appRow.unit_id),
    tenantId,
    Number(appRow.landlord_id),
    startDate,
    endDate,
    monthlyRent,
    deposit,
    trustRef
  );
  const leaseId = Number(leaseRes.lastInsertRowid);

  // Create initial move-in invoice (first month rent + security deposit)
  const billingPeriod = startDate.slice(0, 7);
  const invNum = `INV-${billingPeriod.replace('-', '')}-NEW${leaseId}`;
  db.prepare(`
    INSERT INTO invoices (
      invoice_number, lease_id, tenant_id, billing_period, issue_date, due_date,
      rent_amount, other_charges, other_description, total_amount, amount_paid, status, arrears_stage
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'Security Deposit (Trust Account)', ?, 0, 'Unpaid', 'None')
  `).run(
    invNum, leaseId, tenantId, billingPeriod, startDate, startDate,
    monthlyRent, deposit, monthlyRent + deposit
  );

  // Schedule Ingoing Inspection + 6 standard rooms
  const inspRes = db.prepare(`
    INSERT INTO inspections (unit_id, lease_id, inspection_type, scheduled_date, status, overall_summary)
    VALUES (?, ?, 'Ingoing', ?, 'Scheduled', 'Auto-scheduled joint ingoing inspection per SA Rental Housing Act.')
  `).run(Number(appRow.unit_id), leaseId, startDate);
  const inspId = Number(inspRes.lastInsertRowid);
  const defaultRooms = [
    'Entrance & Security',
    'Lounge & Dining Area',
    'Kitchen & Appliances',
    'Main Bedroom & BICs',
    'Bathrooms & Geyser',
    'Exterior / Balcony / Parking',
  ];
  const insertRoom = db.prepare(`
    INSERT INTO inspection_items (inspection_id, room_area, condition, agent_notes)
    VALUES (?, ?, 'Good', 'Pending ingoing walkthrough.')
  `);
  for (const room of defaultRooms) {
    insertRoom.run(inspId, room);
  }

  // Update unit status and application stage
  db.prepare("UPDATE units SET status = 'Occupied' WHERE id = ?").run(Number(appRow.unit_id));
  db.prepare("UPDATE applications SET stage = 'Onboarded' WHERE id = ?").run(appId);

  res.status(201).json({
    ok: true,
    tenantId,
    leaseId,
    leaseCode,
    inspectionId: inspId,
  });
});
