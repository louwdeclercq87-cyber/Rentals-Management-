import { Router } from 'express';
import { getDb } from '../db.ts';
import { requireRole } from '../middleware.ts';
import type { AuthedRequest } from '../middleware.ts';

export const financialsRouter = Router();

financialsRouter.get('/invoices', (req: AuthedRequest, res) => {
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
  } else if (user.role === 'tenant') {
    where = 'WHERE i.tenant_id = ?';
    params.push(user.id);
  } else if (user.role === 'landlord') {
    where = 'WHERE l.landlord_id = ?';
    params.push(user.id);
  }

  const sql = `
    SELECT i.*,
           l.lease_code, l.landlord_id,
           un.unit_number, p.name AS property_name, p.suburb,
           t.name AS tenant_name, t.email AS tenant_email
    FROM invoices i
    JOIN leases l ON l.id = i.lease_id
    JOIN units un ON un.id = l.unit_id
    JOIN properties p ON p.id = un.property_id
    JOIN users t ON t.id = i.tenant_id
    ${where}
    ORDER BY i.billing_period DESC, i.id DESC
  `;

  const invoices = params.length ? db.prepare(sql).all(...params) : db.prepare(sql).all();
  const payments = user.role === 'tenant'
    ? db.prepare('SELECT * FROM payments WHERE tenant_id = ? ORDER BY payment_date DESC, id DESC').all(user.id)
    : user.role === 'agent'
    ? db.prepare(`
        SELECT pay.* FROM payments pay
        JOIN invoices i ON i.id = pay.invoice_id
        JOIN leases l ON l.id = i.lease_id
        JOIN units un ON un.id = l.unit_id
        JOIN properties p ON p.id = un.property_id
        WHERE p.assigned_agent_id = ?
        ORDER BY pay.payment_date DESC, pay.id DESC LIMIT 100
      `).all(user.id)
    : db.prepare(`
        SELECT pay.* FROM payments pay
        JOIN invoices i ON i.id = pay.invoice_id
        JOIN leases l ON l.id = i.lease_id
        JOIN units un ON un.id = l.unit_id
        JOIN properties p ON p.id = un.property_id
        WHERE p.agency_id = ?
        ORDER BY pay.payment_date DESC, pay.id DESC LIMIT 100
      `).all(user.agency_id || 1);

  res.json({ invoices, payments });
});

financialsRouter.post('/invoices', requireRole('agent'), (req: AuthedRequest, res) => {
  const {
    lease_id, billing_period, due_date, rent_amount,
    utilities_electricity, utilities_water, utilities_refuse_sewerage,
    other_charges, other_description,
  } = req.body as Record<string, unknown>;

  if (!lease_id || !billing_period) {
    res.status(400).json({ error: 'Lease and billing period are required' });
    return;
  }

  const db = getDb();
  const lease = db.prepare('SELECT * FROM leases WHERE id = ?').get(Number(lease_id)) as Record<string, unknown> | undefined;
  if (!lease) {
    res.status(404).json({ error: 'Lease not found' });
    return;
  }

  const rent = rent_amount !== undefined ? Number(rent_amount) : Number(lease.monthly_rent);
  const elec = Number(utilities_electricity || 0);
  const water = Number(utilities_water || 0);
  const refuse = Number(utilities_refuse_sewerage || 0);
  const other = Number(other_charges || 0);
  const total = Math.round((rent + elec + water + refuse + other) * 100) / 100;
  const periodStr = String(billing_period);
  const invNum = `INV-${periodStr.replace('-', '')}-L${lease_id}-${Math.floor(10 + Math.random() * 89)}`;

  const result = db.prepare(`
    INSERT INTO invoices (
      invoice_number, lease_id, tenant_id, billing_period, issue_date, due_date,
      rent_amount, utilities_electricity, utilities_water, utilities_refuse_sewerage,
      other_charges, other_description, total_amount, amount_paid, status, arrears_stage
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 'Unpaid', 'None')
  `).run(
    invNum,
    Number(lease_id),
    Number(lease.tenant_id),
    periodStr,
    `${periodStr}-01`,
    String(due_date || `${periodStr}-03`),
    rent, elec, water, refuse, other,
    String(other_description || ''),
    total
  );

  res.status(201).json({ id: Number(result.lastInsertRowid), invoice_number: invNum });
});

financialsRouter.post('/rent-run', requireRole('agent'), (req: AuthedRequest, res) => {
  const { billing_period, default_water, default_refuse } = req.body as {
    billing_period?: string;
    default_water?: number;
    default_refuse?: number;
  };
  const period = billing_period || '2027-01';
  const waterDef = Number(default_water ?? 450);
  const refuseDef = Number(default_refuse ?? 350);

  const db = getDb();
  const activeLeases = req.currentUser!.role === 'agent'
    ? (db.prepare(`
        SELECT l.* FROM leases l
        JOIN units un ON un.id = l.unit_id
        JOIN properties p ON p.id = un.property_id
        WHERE p.assigned_agent_id = ? AND l.status != 'Ended'
      `).all(req.currentUser!.id) as Array<Record<string, unknown>>)
    : (db.prepare(`
        SELECT l.* FROM leases l
        JOIN units un ON un.id = l.unit_id
        JOIN properties p ON p.id = un.property_id
        WHERE p.agency_id = ? AND l.status != 'Ended'
      `).all(req.currentUser!.agency_id || 1) as Array<Record<string, unknown>>);

  let createdCount = 0;
  const checkStmt = db.prepare('SELECT id FROM invoices WHERE lease_id = ? AND billing_period = ?');
  const insertStmt = db.prepare(`
    INSERT INTO invoices (
      invoice_number, lease_id, tenant_id, billing_period, issue_date, due_date,
      rent_amount, utilities_electricity, utilities_water, utilities_refuse_sewerage,
      other_charges, other_description, total_amount, amount_paid, status, arrears_stage
    ) VALUES (?, ?, ?, ?, ?, ?, ?, 0, ?, ?, 0, '', ?, 0, 'Unpaid', 'None')
  `);

  for (const lease of activeLeases) {
    const existing = checkStmt.get(Number(lease.id), period);
    if (existing) continue;
    const rent = Number(lease.monthly_rent);
    const total = rent + waterDef + refuseDef;
    const invNum = `INV-${period.replace('-', '')}-${String(lease.lease_code).split('-').pop()}`;
    insertStmt.run(
      invNum, Number(lease.id), Number(lease.tenant_id), period,
      `${period}-01`, `${period}-03`, rent, waterDef, refuseDef, total
    );
    createdCount += 1;
  }

  res.json({ ok: true, createdCount, billing_period: period });
});

financialsRouter.post('/invoices/:id/pay', requireRole('agent', 'tenant'), (req: AuthedRequest, res) => {
  const invoiceId = Number(req.params.id);
  const user = req.currentUser!;
  const { amount, method, reference, payment_date } = req.body as {
    amount?: number;
    method?: string;
    reference?: string;
    payment_date?: string;
  };

  const db = getDb();
  const inv = db.prepare(`
    SELECT i.*, l.landlord_id
    FROM invoices i
    JOIN leases l ON l.id = i.lease_id
    WHERE i.id = ?
  `).get(invoiceId) as Record<string, unknown> | undefined;

  if (!inv) {
    res.status(404).json({ error: 'Invoice not found' });
    return;
  }
  if (user.role === 'tenant' && Number(inv.tenant_id) !== user.id) {
    res.status(403).json({ error: 'Cannot pay another tenant invoice' });
    return;
  }

  const remaining = Math.max(0, Number(inv.total_amount) - Number(inv.amount_paid));
  const payAmount = amount ? Number(amount) : remaining;
  if (payAmount <= 0) {
    res.status(400).json({ error: 'Payment amount must be greater than zero' });
    return;
  }

  const newPaid = Math.round((Number(inv.amount_paid) + payAmount) * 100) / 100;
  const newStatus = newPaid >= Number(inv.total_amount) - 0.01 ? 'Paid' : 'Partially Paid';
  const payRef = reference || `EFT-${Date.now().toString().slice(-6)}`;
  const payDate = payment_date || new Date().toISOString().slice(0, 10);

  db.prepare(`
    INSERT INTO payments (invoice_id, tenant_id, amount, payment_date, method, reference, recorded_by)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `).run(invoiceId, Number(inv.tenant_id), payAmount, payDate, method || 'EFT', payRef, user.role === 'tenant' ? 'Tenant Portal' : user.name);

  db.prepare(`
    UPDATE invoices
    SET amount_paid = ?, status = ?, arrears_stage = CASE WHEN ? = 'Paid' THEN 'None' ELSE arrears_stage END
    WHERE id = ?
  `).run(newPaid, newStatus, newStatus, invoiceId);

  // Sync pending landlord statement if exists for this billing period
  const pendingStmt = db.prepare(`
    SELECT * FROM landlord_statements
    WHERE landlord_id = ? AND billing_period = ? AND status = 'Pending Payout'
  `).get(Number(inv.landlord_id), String(inv.billing_period)) as Record<string, unknown> | undefined;

  if (pendingStmt) {
    const landlord = db.prepare('SELECT commission_pct FROM users WHERE id = ?').get(Number(inv.landlord_id)) as { commission_pct: number };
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

  res.json({ ok: true, status: newStatus, amount_paid: newPaid, reference: payRef });
});

financialsRouter.post('/invoices/:id/arrears-notice', requireRole('agent'), (req: AuthedRequest, res) => {
  const invoiceId = Number(req.params.id);
  const { stage } = req.body as { stage?: string };
  const nextStage = stage || '7-Day Demand Sent';

  const db = getDb();
  const inv = db.prepare(`
    SELECT i.*, un.property_id, un.unit_number, p.name AS property_name
    FROM invoices i
    JOIN leases l ON l.id = i.lease_id
    JOIN units un ON un.id = l.unit_id
    JOIN properties p ON p.id = un.property_id
    WHERE i.id = ?
  `).get(invoiceId) as Record<string, unknown> | undefined;

  if (!inv) {
    res.status(404).json({ error: 'Invoice not found' });
    return;
  }

  db.prepare("UPDATE invoices SET arrears_stage = ?, status = 'Overdue' WHERE id = ?").run(nextStage, invoiceId);

  const outstanding = Math.round((Number(inv.total_amount) - Number(inv.amount_paid)) * 100) / 100;
  db.prepare(`
    INSERT INTO messages (
      thread_subject, participant_user_id, sender_user_id, property_id, body, is_read_by_agent, is_read_by_participant
    ) VALUES (?, ?, ?, ?, ?, 1, 0)
  `).run(
    `Account Arrears Notice — ${inv.invoice_number}`,
    Number(inv.tenant_id),
    req.currentUser!.id,
    Number(inv.property_id),
    `OFFICIAL NOTICE (${nextStage}): Invoice ${inv.invoice_number} for ${inv.unit_number}, ${inv.property_name} has an overdue balance of R ${outstanding.toLocaleString('en-ZA', { minimumFractionDigits: 2 })}. Please settle via EFT or upload proof of payment through your Tenant Portal.`,
  );

  res.json({ ok: true, arrears_stage: nextStage });
});

financialsRouter.get('/statements', requireRole('agent', 'landlord'), (req: AuthedRequest, res) => {
  const user = req.currentUser!;
  const db = getDb();

  const where = user.role === 'landlord'
    ? 'WHERE ls.landlord_id = ?'
    : user.role === 'agent'
    ? 'WHERE ls.landlord_id IN (SELECT DISTINCT landlord_id FROM properties WHERE assigned_agent_id = ?)'
    : 'WHERE u.agency_id = ?';
  const sql = `
    SELECT ls.*, u.name AS landlord_name, u.entity_name, u.bank_name, u.bank_account_masked, u.commission_pct
    FROM landlord_statements ls
    JOIN users u ON u.id = ls.landlord_id
    ${where}
    ORDER BY ls.billing_period DESC, ls.id DESC
  `;
  const statements = user.role === 'landlord' || user.role === 'agent'
    ? db.prepare(sql).all(user.id)
    : db.prepare(sql).all(user.agency_id || 1);
  res.json({ statements });
});

financialsRouter.post('/statements/generate', requireRole('agent'), (req: AuthedRequest, res) => {
  const { billing_period } = req.body as { billing_period?: string };
  const period = billing_period || '2026-12';
  const db = getDb();

  const user = req.currentUser!;
  const landlords = (user.role === 'agent'
    ? db.prepare(`
        SELECT DISTINCT u.* FROM users u
        JOIN properties p ON p.landlord_id = u.id
        WHERE u.role = 'landlord' AND p.assigned_agent_id = ?
      `).all(user.id)
    : db.prepare("SELECT * FROM users WHERE role = 'landlord' AND agency_id = ?").all(user.agency_id || 1)
  ) as Array<Record<string, unknown>>;
  let generated = 0;

  for (const ld of landlords) {
    const ldId = Number(ld.id);
    const exists = db.prepare('SELECT id FROM landlord_statements WHERE landlord_id = ? AND billing_period = ?').get(ldId, period);
    if (exists) continue;

    const grossRow = db.prepare(`
      SELECT COALESCE(SUM(i.amount_paid), 0) AS gross
      FROM invoices i
      JOIN leases l ON l.id = i.lease_id
      WHERE l.landlord_id = ? AND i.billing_period = ?
    `).get(ldId, period) as { gross: number };

    const maintRow = db.prepare(`
      SELECT COALESCE(SUM(mt.final_cost), 0) AS mcost
      FROM maintenance_tickets mt
      JOIN units un ON un.id = mt.unit_id
      JOIN properties p ON p.id = un.property_id
      WHERE p.landlord_id = ? AND mt.status = 'Completed' AND mt.cost_responsibility = 'Landlord'
        AND substr(mt.completed_at, 1, 7) = ?
    `).get(ldId, period) as { mcost: number };

    const levyRow = db.prepare('SELECT COALESCE(SUM(monthly_levy_estimate), 0) AS levy FROM properties WHERE landlord_id = ?').get(ldId) as { levy: number };

    const gross = Number(grossRow.gross || 0);
    const feePct = Number(ld.commission_pct || 8.0);
    const fee = Math.round(gross * (feePct / 100) * 100) / 100;
    const vat = Math.round(fee * 0.15 * 100) / 100;
    const maint = Number(maintRow.mcost || 0);
    const levy = Number(levyRow.levy || 0);
    const net = Math.round((gross - fee - vat - maint - levy) * 100) / 100;

    const initials = String(ld.avatar_initials || 'LD');
    const stmtNum = `STMT-${initials}-${period.replace('-', '')}`;
    db.prepare(`
      INSERT INTO landlord_statements (
        statement_number, landlord_id, billing_period, gross_collected, management_fee_excl_vat,
        vat_on_fee, maintenance_deductions, municipal_levy_deductions, net_payout, status, notes
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'Pending Payout', 'Auto-generated monthly owner remittance statement.')
    `).run(stmtNum, ldId, period, gross, fee, vat, maint, levy, net);
    generated += 1;
  }

  res.json({ ok: true, generated, billing_period: period });
});

financialsRouter.post('/statements/:id/payout', requireRole('agent'), (req: AuthedRequest, res) => {
  const id = Number(req.params.id);
  const { payout_reference, payout_date } = req.body as { payout_reference?: string; payout_date?: string };
  const db = getDb();
  const user = req.currentUser!;
  const statement = db.prepare(`
    SELECT ls.id, u.agency_id
    FROM landlord_statements ls
    JOIN users u ON u.id = ls.landlord_id
    WHERE ls.id = ?
  `).get(id) as { id: number; agency_id: number } | undefined;
  if (!statement) {
    res.status(404).json({ error: 'Statement not found' });
    return;
  }
  if (Number(statement.agency_id || 1) !== Number(user.agency_id || 1)) {
    res.status(403).json({ error: 'This statement belongs to another agency' });
    return;
  }
  if (user.role === 'agent') {
    const managed = db.prepare(`
      SELECT 1 AS ok
      FROM landlord_statements ls
      JOIN properties p ON p.landlord_id = ls.landlord_id
      WHERE ls.id = ? AND p.assigned_agent_id = ?
      LIMIT 1
    `).get(id, user.id);
    if (!managed) {
      res.status(403).json({ error: 'You do not manage this landlord' });
      return;
    }
  }

  const ref = payout_reference || `EFT-OUT-${Date.now().toString().slice(-6)}`;
  const date = payout_date || new Date().toISOString().slice(0, 10);

  db.prepare(`
    UPDATE landlord_statements
    SET status = 'Paid Out', payout_reference = ?, payout_date = ?
    WHERE id = ?
  `).run(ref, date, id);

  res.json({ ok: true, payout_reference: ref, payout_date: date });
});
