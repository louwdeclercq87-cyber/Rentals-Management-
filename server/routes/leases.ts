import { Router } from 'express';
import { getDb } from '../db.ts';
import { requireRole } from '../middleware.ts';
import type { AuthedRequest } from '../middleware.ts';
import { denyUnlessLease, denyUnlessUnit } from '../access.ts';

export const leasesRouter = Router();

leasesRouter.get('/', (req: AuthedRequest, res) => {
  const user = req.currentUser!;
  const db = getDb();

  let where = '';
  const params: Array<number> = [];
  if (user.role === 'agent') {
    where = 'WHERE p.assigned_agent_id = ?';
    params.push(user.id);
  } else if (user.role === 'landlord') {
    where = 'WHERE l.landlord_id = ?';
    params.push(user.id);
  } else if (user.role === 'tenant') {
    where = 'WHERE l.tenant_id = ?';
    params.push(user.id);
  }

  const sql = `
    SELECT l.*,
           un.unit_number, un.unit_type, un.size_sqm,
           p.id AS property_id, p.name AS property_name, p.suburb, p.city,
           t.name AS tenant_name, t.email AS tenant_email, t.phone AS tenant_phone,
           ld.name AS landlord_name, ld.entity_name AS landlord_entity
    FROM leases l
    JOIN units un ON un.id = l.unit_id
    JOIN properties p ON p.id = un.property_id
    JOIN users t ON t.id = l.tenant_id
    JOIN users ld ON ld.id = l.landlord_id
    ${where}
    ORDER BY l.end_date ASC
  `;

  const leases = params.length ? db.prepare(sql).all(...params) : db.prepare(sql).all();
  res.json({ leases });
});

leasesRouter.post('/', requireRole('agent'), (req: AuthedRequest, res) => {
  const {
    unit_id, tenant_id, lease_type, start_date, end_date, monthly_rent,
    escalation_pct, deposit_principal, deposit_interest_rate, special_conditions,
  } = req.body as Record<string, unknown>;

  if (!unit_id || !tenant_id || !start_date || !end_date || !monthly_rent) {
    res.status(400).json({ error: 'Unit, tenant, dates, and monthly rent are required' });
    return;
  }

  const db = getDb();
  const unitInfo = db.prepare(`
    SELECT un.id, un.unit_number, p.landlord_id
    FROM units un JOIN properties p ON p.id = un.property_id
    WHERE un.id = ?
  `).get(Number(unit_id)) as { id: number; unit_number: string; landlord_id: number } | undefined;

  if (!unitInfo) {
    res.status(404).json({ error: 'Unit not found' });
    return;
  }
  if (!denyUnlessUnit(req.currentUser!, unitInfo.id, res)) return;

  const code = `LSE-${String(start_date).slice(0, 4)}-${Math.floor(100 + Math.random() * 899)}`;
  const trustRef = `PP-TR-${unitInfo.id}-${Math.floor(100 + Math.random() * 899)}`;
  const rent = Number(monthly_rent);
  const deposit = deposit_principal ? Number(deposit_principal) : rent * 2;

  const result = db.prepare(`
    INSERT INTO leases (
      lease_code, unit_id, tenant_id, landlord_id, lease_type, start_date, end_date,
      monthly_rent, escalation_pct, due_day, deposit_principal, deposit_interest_rate,
      deposit_interest_accrued, trust_account_ref, status, special_conditions
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?, 0, ?, 'Active', ?)
  `).run(
    code,
    unitInfo.id,
    Number(tenant_id),
    unitInfo.landlord_id,
    String(lease_type || 'Fixed Term (CPA)'),
    String(start_date),
    String(end_date),
    rent,
    Number(escalation_pct || 8.0),
    deposit,
    Number(deposit_interest_rate || 6.25),
    trustRef,
    String(special_conditions || '')
  );

  db.prepare("UPDATE units SET status = 'Occupied' WHERE id = ?").run(unitInfo.id);

  res.status(201).json({ id: Number(result.lastInsertRowid), lease_code: code });
});

leasesRouter.post('/:id/renew', requireRole('agent'), (req: AuthedRequest, res) => {
  const leaseId = Number(req.params.id);
  const { proposed_rent, proposed_end_date, execute_immediately } = req.body as {
    proposed_rent?: number;
    proposed_end_date?: string;
    execute_immediately?: boolean;
  };

  const db = getDb();
  const lease = db.prepare('SELECT * FROM leases WHERE id = ?').get(leaseId) as Record<string, unknown> | undefined;
  if (!lease) {
    res.status(404).json({ error: 'Lease not found' });
    return;
  }
  if (!denyUnlessLease(req.currentUser!, leaseId, res)) return;

  const esc = Number(lease.escalation_pct || 8.0);
  const nextRent = proposed_rent ? Number(proposed_rent) : Math.round(Number(lease.monthly_rent) * (1 + esc / 100));
  const endDt = new Date(`${String(lease.end_date)}T00:00:00Z`);
  endDt.setUTCFullYear(endDt.getUTCFullYear() + 1);
  const nextEnd = proposed_end_date || endDt.toISOString().slice(0, 10);

  if (execute_immediately) {
    db.prepare(`
      UPDATE leases
      SET monthly_rent = ?, end_date = ?, status = 'Active',
          renewal_proposed_rent = NULL, renewal_proposed_end_date = NULL
      WHERE id = ?
    `).run(nextRent, nextEnd, leaseId);
  } else {
    db.prepare(`
      UPDATE leases
      SET status = 'Renewal Offered',
          renewal_proposed_rent = ?,
          renewal_proposed_end_date = ?
      WHERE id = ?
    `).run(nextRent, nextEnd, leaseId);
  }

  res.json({ ok: true, nextRent, nextEnd });
});

leasesRouter.post('/:id/respond-renewal', requireRole('tenant', 'agent'), (req: AuthedRequest, res) => {
  const leaseId = Number(req.params.id);
  const { accept } = req.body as { accept: boolean };
  const db = getDb();
  const lease = db.prepare('SELECT * FROM leases WHERE id = ?').get(leaseId) as Record<string, unknown> | undefined;
  if (!lease) {
    res.status(404).json({ error: 'Lease not found' });
    return;
  }
  if (req.currentUser!.role === 'agent' && !denyUnlessLease(req.currentUser!, leaseId, res)) return;

  if (accept && lease.renewal_proposed_rent && lease.renewal_proposed_end_date) {
    db.prepare(`
      UPDATE leases
      SET monthly_rent = ?, end_date = ?, status = 'Active',
          renewal_proposed_rent = NULL, renewal_proposed_end_date = NULL
      WHERE id = ?
    `).run(Number(lease.renewal_proposed_rent), String(lease.renewal_proposed_end_date), leaseId);
  } else {
    db.prepare(`
      UPDATE leases
      SET status = 'Notice Given',
          renewal_proposed_rent = NULL, renewal_proposed_end_date = NULL
      WHERE id = ?
    `).run(leaseId);
  }

  res.json({ ok: true });
});

leasesRouter.post('/:id/terminate-notice', requireRole('agent'), (req: AuthedRequest, res) => {
  const leaseId = Number(req.params.id);
  const db = getDb();
  const lease = db.prepare('SELECT * FROM leases WHERE id = ?').get(leaseId) as Record<string, unknown> | undefined;
  if (!lease) {
    res.status(404).json({ error: 'Lease not found' });
    return;
  }
  if (!denyUnlessLease(req.currentUser!, leaseId, res)) return;

  db.prepare("UPDATE leases SET status = 'Notice Given' WHERE id = ?").run(leaseId);

  const inspRes = db.prepare(`
    INSERT INTO inspections (unit_id, lease_id, inspection_type, scheduled_date, status, overall_summary)
    VALUES (?, ?, 'Outgoing', ?, 'Scheduled', 'Auto-scheduled outgoing inspection following lease termination notice.')
  `).run(Number(lease.unit_id), leaseId, String(lease.end_date));

  const inspId = Number(inspRes.lastInsertRowid);
  const rooms = [
    'Entrance & Security',
    'Lounge & Dining Area',
    'Kitchen & Appliances',
    'Main Bedroom & BICs',
    'Bathrooms & Geyser',
    'Exterior / Balcony / Parking',
  ];
  const stmt = db.prepare("INSERT INTO inspection_items (inspection_id, room_area, condition, agent_notes) VALUES (?, ?, 'Good', 'Pending outgoing walkthrough.')");
  for (const r of rooms) stmt.run(inspId, r);

  res.json({ ok: true, outgoingInspectionId: inspId });
});
