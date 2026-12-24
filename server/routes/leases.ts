import { Router } from 'express';
import type { DatabaseSync } from 'node:sqlite';
import { getDb, logAgencyActivity } from '../db.ts';
import { requireRole } from '../middleware.ts';
import type { AuthedRequest } from '../middleware.ts';

export const leasesRouter = Router();

function currentInterestPeriod(): string {
  return new Date().toISOString().slice(0, 7);
}

function applyDepositArrearsToInvoices(
  db: DatabaseSync,
  leaseId: number,
  landlordId: number,
  tenantId: number,
  amount: number,
  reference: string,
  recordedBy: string,
): number {
  let remainingToApply = Math.round(Math.max(0, amount) * 100) / 100;
  if (remainingToApply <= 0) return 0;

  const invoices = db.prepare(`
    SELECT * FROM invoices
    WHERE lease_id = ? AND (total_amount - amount_paid) > 0.01
    ORDER BY due_date ASC, id ASC
  `).all(leaseId) as Array<Record<string, unknown>>;

  const payDate = new Date().toISOString().slice(0, 10);
  let applied = 0;

  for (const inv of invoices) {
    if (remainingToApply <= 0.009) break;
    const outstanding = Math.round((Number(inv.total_amount) - Number(inv.amount_paid)) * 100) / 100;
    const payAmount = Math.min(outstanding, remainingToApply);
    if (payAmount <= 0) continue;

    const newPaid = Math.round((Number(inv.amount_paid) + payAmount) * 100) / 100;
    const newStatus = newPaid >= Number(inv.total_amount) - 0.01 ? 'Paid' : 'Partially Paid';

    db.prepare(`
      INSERT INTO payments (invoice_id, tenant_id, amount, payment_date, method, reference, recorded_by)
      VALUES (?, ?, ?, ?, 'Deposit Settlement', ?, ?)
    `).run(Number(inv.id), tenantId, payAmount, payDate, reference, recordedBy);

    db.prepare(`
      UPDATE invoices
      SET amount_paid = ?, status = ?, arrears_stage = CASE WHEN ? = 'Paid' THEN 'None' ELSE arrears_stage END
      WHERE id = ?
    `).run(newPaid, newStatus, newStatus, Number(inv.id));

    const pendingStmt = db.prepare(`
      SELECT * FROM landlord_statements
      WHERE landlord_id = ? AND billing_period = ? AND status = 'Pending Payout'
    `).get(landlordId, String(inv.billing_period)) as Record<string, unknown> | undefined;

    if (pendingStmt) {
      const landlord = db.prepare('SELECT commission_pct FROM users WHERE id = ?').get(landlordId) as { commission_pct: number };
      const newGross = Math.round((Number(pendingStmt.gross_collected) + payAmount) * 100) / 100;
      const newFee = Math.round(newGross * (landlord.commission_pct / 100) * 100) / 100;
      const newVat = Math.round(newFee * 0.15 * 100) / 100;
      const newNet = Math.round((newGross - newFee - newVat - Number(pendingStmt.maintenance_deductions) - Number(pendingStmt.municipal_levy_deductions)) * 100) / 100;
      db.prepare(`
        UPDATE landlord_statements
        SET gross_collected = ?, management_fee_excl_vat = ?, vat_on_fee = ?, net_payout = ?
        WHERE id = ?
      `).run(newGross, newFee, newVat, newNet, Number(pendingStmt.id));
    }

    remainingToApply = Math.round((remainingToApply - payAmount) * 100) / 100;
    applied = Math.round((applied + payAmount) * 100) / 100;
  }

  return applied;
}

leasesRouter.get('/', (req: AuthedRequest, res) => {
  const user = req.currentUser!;
  const db = getDb();

  let where = '';
  const params: Array<number> = [];
  if (user.role === 'agency') {
    where = 'WHERE p.agency_id = ?';
    params.push(user.agency_id || 1);
  } else if (user.role === 'agent') {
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

  logAgencyActivity(
    req.currentUser!.agency_id || 1,
    req.currentUser!,
    'Leases',
    `Notice to Vacate Logged (${String(lease.lease_code)})`,
    `Auto-scheduled Outgoing Inspection for ${String(lease.end_date)}.`
  );

  res.json({ ok: true, outgoingInspectionId: inspId });
});

// Monthly Trust Deposit Interest Accrual (Rental Housing Act Section 5(3)(d))
leasesRouter.post('/accrue-interest', requireRole('agent'), (req: AuthedRequest, res) => {
  const user = req.currentUser!;
  const db = getDb();

  const period = currentInterestPeriod();
  const activeLeases = (
    user.role === 'agent'
      ? db.prepare(`
          SELECT l.id, l.lease_code, l.deposit_principal, l.deposit_interest_rate, l.deposit_interest_accrued,
                 l.deposit_interest_last_accrued_period
          FROM leases l
          JOIN units un ON un.id = l.unit_id
          JOIN properties p ON p.id = un.property_id
          WHERE p.assigned_agent_id = ? AND l.status != 'Ended'
        `).all(user.id)
      : db.prepare(`
          SELECT l.id, l.lease_code, l.deposit_principal, l.deposit_interest_rate, l.deposit_interest_accrued,
                 l.deposit_interest_last_accrued_period
          FROM leases l
          JOIN units un ON un.id = l.unit_id
          JOIN properties p ON p.id = un.property_id
          WHERE p.agency_id = ? AND l.status != 'Ended'
        `).all(user.agency_id || 1)
  ) as Array<Record<string, unknown>>;

  let totalAdded = 0;
  let leasesUpdated = 0;
  const upd = db.prepare(`
    UPDATE leases
    SET deposit_interest_accrued = ROUND(deposit_interest_accrued + ?, 2),
        deposit_interest_last_accrued_period = ?
    WHERE id = ? AND deposit_interest_last_accrued_period != ?
  `);
  db.exec('BEGIN');
  try {
    for (const l of activeLeases) {
      if (String(l.deposit_interest_last_accrued_period || '') === period) continue;
      const principal = Number(l.deposit_principal || 0);
      const annualRate = Number(l.deposit_interest_rate || 6.25);
      const monthlyInterest = Math.round((principal * (annualRate / 100) / 12) * 100) / 100;
      const result = upd.run(monthlyInterest, period, Number(l.id), period);
      if (Number(result.changes) > 0) {
        leasesUpdated += 1;
        totalAdded += monthlyInterest;
      }
    }
    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
  totalAdded = Math.round(totalAdded * 100) / 100;

  if (leasesUpdated > 0) {
    logAgencyActivity(
      user.agency_id || 1,
      user,
      'Trust Accounting',
      `Posted Monthly Trust Interest (${leasesUpdated} Leases)`,
      `Accrued R ${totalAdded.toLocaleString('en-ZA', { minimumFractionDigits: 2 })} across active Section 54 trust deposits for ${period}.`
    );
  }

  res.json({
    ok: true,
    leasesUpdated,
    totalInterestAdded: totalAdded,
    billing_period: period,
    alreadyPosted: leasesUpdated === 0,
  });
});

// Preview Section 54 Deposit Settlement (auto-pulls unpaid arrears & outgoing inspection damages)
leasesRouter.get('/:id/settlement-preview', requireRole('agent'), (req: AuthedRequest, res) => {
  const leaseId = Number(req.params.id);
  const db = getDb();

  const lease = db.prepare(`
    SELECT l.*, un.unit_number, p.id AS property_id, p.name AS property_name,
           t.name AS tenant_name, t.email AS tenant_email, ld.name AS landlord_name
    FROM leases l
    JOIN units un ON un.id = l.unit_id
    JOIN properties p ON p.id = un.property_id
    JOIN users t ON t.id = l.tenant_id
    JOIN users ld ON ld.id = l.landlord_id
    WHERE l.id = ?
  `).get(leaseId) as Record<string, unknown> | undefined;

  if (!lease) {
    res.status(404).json({ error: 'Lease not found' });
    return;
  }

  const arrearsRow = db.prepare(`
    SELECT COALESCE(SUM(total_amount - amount_paid), 0) AS unpaid
    FROM invoices
    WHERE lease_id = ? AND (total_amount - amount_paid) > 0.01
  `).get(leaseId) as { unpaid: number };

  const outgoingInsp = db.prepare(`
    SELECT id, scheduled_date, status, estimated_deposit_deduction
    FROM inspections
    WHERE lease_id = ? AND inspection_type = 'Outgoing'
    ORDER BY id DESC
    LIMIT 1
  `).get(leaseId) as { id: number; scheduled_date: string; status: string; estimated_deposit_deduction: number } | undefined;

  const principal = Number(lease.deposit_principal || 0);
  const interest = Number(lease.deposit_interest_accrued || 0);
  const grossDeposit = Math.round((principal + interest) * 100) / 100;
  const arrearsDeduction = Math.round(Number(arrearsRow.unpaid || 0) * 100) / 100;
  const inspectionDamages = Math.round(Number(outgoingInsp?.estimated_deposit_deduction || 0) * 100) / 100;
  const netRefund = Math.round((grossDeposit - arrearsDeduction - inspectionDamages) * 100) / 100;

  res.json({
    lease,
    breakdown: {
      principal,
      interest,
      grossDeposit,
      arrearsDeduction,
      inspectionDamages,
      outgoingInspectionStatus: outgoingInsp?.status || 'None Scheduled',
      netRefund,
    },
  });
});

// Finalize Section 54 Deposit Settlement, End Lease & Mark Unit Vacant
leasesRouter.post('/:id/settle-deposit', requireRole('agent'), (req: AuthedRequest, res) => {
  const leaseId = Number(req.params.id);
  const user = req.currentUser!;
  const {
    arrears_deduction,
    damages_deduction,
    other_deduction,
    other_description,
    payout_reference,
  } = req.body as Record<string, unknown>;

  const db = getDb();
  const lease = db.prepare(`
    SELECT l.*, un.unit_number, p.id AS property_id, p.name AS property_name, t.name AS tenant_name
    FROM leases l
    JOIN units un ON un.id = l.unit_id
    JOIN properties p ON p.id = un.property_id
    JOIN users t ON t.id = l.tenant_id
    WHERE l.id = ?
  `).get(leaseId) as Record<string, unknown> | undefined;

  if (!lease) {
    res.status(404).json({ error: 'Lease not found' });
    return;
  }
  if (String(lease.status) === 'Ended') {
    res.status(409).json({ error: 'Deposit for this lease has already been settled' });
    return;
  }

  const principal = Number(lease.deposit_principal || 0);
  const interest = Number(lease.deposit_interest_accrued || 0);
  const gross = Math.round((principal + interest) * 100) / 100;
  const arrears = Math.max(0, Number(arrears_deduction || 0));
  const damages = Math.max(0, Number(damages_deduction || 0));
  const other = Math.max(0, Number(other_deduction || 0));
  const totalDeductions = Math.round((arrears + damages + other) * 100) / 100;
  const netRefund = Math.round((gross - totalDeductions) * 100) / 100;
  const ref = String(payout_reference || `DEP-SETTLE-${String(lease.lease_code).split('-').pop()}`).trim();

  db.exec('BEGIN');
  try {
    const ended = db.prepare("UPDATE leases SET status = 'Ended' WHERE id = ? AND status != 'Ended'").run(leaseId);
    if (Number(ended.changes) === 0) {
      db.exec('ROLLBACK');
      res.status(409).json({ error: 'Deposit for this lease has already been settled' });
      return;
    }

    applyDepositArrearsToInvoices(
      db,
      leaseId,
      Number(lease.landlord_id),
      Number(lease.tenant_id),
      arrears,
      ref,
      user.name,
    );

    const otherActive = db.prepare(`
      SELECT id FROM leases WHERE unit_id = ? AND id != ? AND status != 'Ended' LIMIT 1
    `).get(Number(lease.unit_id), leaseId);
    if (!otherActive) {
      db.prepare("UPDATE units SET status = 'Vacant' WHERE id = ?").run(Number(lease.unit_id));
    }
    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }

  // Save formal Deposit Settlement Statement to Documents vault
  const summaryText = [
    `SECTION 54 TRUST DEPOSIT SETTLEMENT STATEMENT`,
    `Lease: ${String(lease.lease_code)} | Unit: ${String(lease.unit_number)}, ${String(lease.property_name)}`,
    `Tenant: ${String(lease.tenant_name)} | Reference: ${ref}`,
    `Deposit Principal: R ${principal.toFixed(2)} + Interest Accrued: R ${interest.toFixed(2)} = Gross: R ${gross.toFixed(2)}`,
    `Less Arrears: R ${arrears.toFixed(2)} | Less Inspection Damages: R ${damages.toFixed(2)} | Less Other (${String(other_description || 'N/A')}): R ${other.toFixed(2)}`,
    `Net Deposit Refund to Tenant: R ${Math.max(0, netRefund).toFixed(2)}${netRefund < 0 ? ` (Shortfall Owed by Tenant: R ${Math.abs(netRefund).toFixed(2)})` : ''}`,
  ].join('\n');

  db.prepare(`
    INSERT INTO documents (title, category, property_id, lease_id, owner_user_id, visibility, file_name, file_size, summary_content)
    VALUES (?, 'Trust & Deposit Settlement', ?, ?, ?, 'both', ?, '145 KB', ?)
  `).run(
    `Deposit Settlement — ${String(lease.lease_code)} (${String(lease.tenant_name)})`,
    Number(lease.property_id),
    leaseId,
    Number(lease.tenant_id),
    `Deposit_Settlement_${String(lease.lease_code)}.pdf`,
    summaryText
  );

  // Notify tenant
  db.prepare(`
    INSERT INTO messages (thread_subject, participant_user_id, sender_user_id, property_id, body, is_read_by_agent, is_read_by_participant)
    VALUES (?, ?, ?, ?, ?, 1, 0)
  `).run(
    `Deposit Settlement Finalized — ${String(lease.lease_code)}`,
    Number(lease.tenant_id),
    user.id,
    Number(lease.property_id),
    `Your Section 54 trust deposit settlement for ${String(lease.unit_number)}, ${String(lease.property_name)} has been finalized (Ref: ${ref}). Gross Trust Held: R ${gross.toFixed(2)} | Total Deductions: R ${totalDeductions.toFixed(2)} | Net Refund: R ${Math.max(0, netRefund).toFixed(2)}.`
  );

  logAgencyActivity(
    user.agency_id || 1,
    user,
    'Trust Accounting',
    `Settled Deposit & Vacated ${String(lease.unit_number)} (${String(lease.lease_code)})`,
    `Gross R ${gross.toFixed(2)} − Deductions R ${totalDeductions.toFixed(2)} = Net Refund R ${Math.max(0, netRefund).toFixed(2)} (Ref: ${ref}).`
  );

  res.json({ ok: true, gross, totalDeductions, netRefund, reference: ref });
});
