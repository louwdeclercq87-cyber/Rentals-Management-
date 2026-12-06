// A move-in receipt must not pay the trust deposit out to the owner, and saving a
// finished repair must not move its cost into a second month's statement.
// node --no-warnings test/owner-remittance.ts
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { Server } from 'node:http';
import express from 'express';

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'rentals-trust-'));
process.env.RENTALS_DB_PATH = path.join(dir, 'rentals.db');

const { initDb, getDb } = await import('../server/db.ts');
const { ownerCollected } = await import('../server/collections.ts');
const { financialsRouter } = await import('../server/routes/financials.ts');
const { applicationsRouter } = await import('../server/routes/applications.ts');
const { maintenanceRouter } = await import('../server/routes/maintenance.ts');

initDb();
const db = getDb();

let problems = 0;
function check(cond: boolean, msg: string): void {
  if (!cond) {
    problems += 1;
    console.log('FAIL', msg);
  } else {
    console.log('ok', msg);
  }
}

const moveIn = {
  total_amount: 76500,
  other_charges: 51000,
  other_description: 'Security Deposit (Trust Account)',
};
check(ownerCollected(76500, moveIn) === 25500, 'a full move-in receipt remits the rent only');
check(ownerCollected(25500, moveIn) === 25500, 'rent is recognised before the deposit');
check(ownerCollected(76500, moveIn) - ownerCollected(25500, moveIn) === 0, 'the deposit receipt adds no owner income');
check(
  ownerCollected(1100, { total_amount: 1100, other_charges: 100, other_description: 'Municipal Utilities Recovery' }) === 1100,
  'utility recoveries stay in owner income',
);

const hendrik = db.prepare("SELECT id, commission_pct FROM users WHERE email = 'hendrik@bothatrust.co.za'").get() as {
  id: number;
  commission_pct: number;
};
const december = db.prepare(
  "SELECT gross_collected FROM landlord_statements WHERE landlord_id = ? AND billing_period = '2026-12'",
).get(hendrik.id) as { gross_collected: number };
const decemberInvoices = db.prepare(`
  SELECT i.amount_paid, i.total_amount, i.other_charges, i.other_description
  FROM invoices i
  JOIN leases l ON l.id = i.lease_id
  WHERE l.landlord_id = ? AND i.billing_period = '2026-12'
`).all(hendrik.id) as Array<{ amount_paid: number; total_amount: number; other_charges: number; other_description: string }>;
const decemberOwner = Math.round(decemberInvoices.reduce((sum, row) => sum + ownerCollected(row.amount_paid, row), 0) * 100) / 100;
check(decemberOwner === december.gross_collected, `existing December remittance is unchanged (${decemberOwner} vs ${december.gross_collected})`);

const agent = db.prepare("SELECT id, role, name FROM users WHERE role = 'agent'").get() as {
  id: number;
  role: 'agent';
  name: string;
};

const app = express();
app.use(express.json());
app.use((req, _res, next) => {
  (req as express.Request & { currentUser: typeof agent }).currentUser = agent;
  next();
});
app.use('/api/financials', financialsRouter);
app.use('/api/applications', applicationsRouter);
app.use('/api/maintenance', maintenanceRouter);

const server = await new Promise<Server>((resolve) => {
  const listening = app.listen(0, '127.0.0.1', () => resolve(listening));
});
const address = server.address();
const port = typeof address === 'object' && address ? address.port : 0;

async function call(urlPath: string, body?: unknown, method = 'POST'): Promise<{ status: number; data: Record<string, unknown> }> {
  const res = await fetch(`http://127.0.0.1:${port}${urlPath}`, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body ?? {}),
  });
  const text = await res.text();
  let data: Record<string, unknown> = {};
  try {
    data = JSON.parse(text) as Record<string, unknown>;
  } catch {
    data = { error: text.slice(0, 180) };
  }
  return { status: res.status, data };
}

const application = db.prepare(
  "SELECT id FROM applications WHERE applicant_email = 'keabetswe.m@witshealth.co.za'",
).get() as { id: number };
const firstOnboard = await call(`/api/applications/${application.id}/onboard`);
check(firstOnboard.status === 201, `onboarding creates the lease (${firstOnboard.status})`);
const secondOnboard = await call(`/api/applications/${application.id}/onboard`);
check(secondOnboard.status === 409, `onboarding the same applicant again is refused (${secondOnboard.status} ${String(secondOnboard.data.error || '')})`);
const leaseCount = db.prepare(`
  SELECT COUNT(*) AS c FROM leases l
  JOIN users t ON t.id = l.tenant_id
  WHERE t.email = 'keabetswe.m@witshealth.co.za'
`).get() as { c: number };
check(leaseCount.c === 1, `one lease is created, not two (${leaseCount.c})`);

const moveInInvoice = db.prepare(`
  SELECT i.id, i.rent_amount, i.other_charges, i.total_amount, i.billing_period, l.landlord_id
  FROM invoices i
  JOIN leases l ON l.id = i.lease_id
  JOIN users t ON t.id = i.tenant_id
  WHERE t.email = 'keabetswe.m@witshealth.co.za'
`).get() as {
  id: number;
  rent_amount: number;
  other_charges: number;
  total_amount: number;
  billing_period: string;
  landlord_id: number;
};
check(moveInInvoice.other_charges === 51000 && moveInInvoice.rent_amount === 25500, 'the move-in invoice bills rent and the trust deposit');
const paid = await call(`/api/financials/invoices/${moveInInvoice.id}/pay`, {
  amount: moveInInvoice.total_amount,
  method: 'EFT',
  reference: 'EFT-MOVEIN',
});
check(paid.status === 200, `the move-in invoice is paid (${paid.status} ${String(paid.data.error || '')})`);
const generated = await call('/api/financials/statements/generate', { billing_period: moveInInvoice.billing_period });
check(generated.status === 200, `the owner statement is generated (${generated.status})`);
const moveInStatement = db.prepare(
  'SELECT gross_collected, management_fee_excl_vat FROM landlord_statements WHERE landlord_id = ? AND billing_period = ?',
).get(moveInInvoice.landlord_id, moveInInvoice.billing_period) as { gross_collected: number; management_fee_excl_vat: number };
check(
  moveInStatement.gross_collected === moveInInvoice.rent_amount,
  `statement gross is the rent ${moveInInvoice.rent_amount}, not the deposit as well (${moveInStatement.gross_collected})`,
);
check(
  moveInStatement.management_fee_excl_vat === 2040,
  `commission is charged on the rent only (${moveInStatement.management_fee_excl_vat})`,
);

const sampleLease = db.prepare(
  'SELECT id, tenant_id FROM leases WHERE landlord_id = ? LIMIT 1',
).get(hendrik.id) as { id: number; tenant_id: number };
db.prepare(`
  INSERT INTO invoices (
    invoice_number, lease_id, tenant_id, billing_period, issue_date, due_date,
    rent_amount, other_charges, other_description, total_amount, amount_paid, status, arrears_stage
  ) VALUES ('INV-202706-TRUST', ?, ?, '2027-06', '2027-06-01', '2027-06-03', 10000, 20000, 'Security Deposit (Trust Account)', 30000, 0, 'Unpaid', 'None')
`).run(sampleLease.id, sampleLease.tenant_id);
db.prepare(`
  INSERT INTO invoices (
    invoice_number, lease_id, tenant_id, billing_period, issue_date, due_date,
    rent_amount, utilities_water, total_amount, amount_paid, status, arrears_stage
  ) VALUES ('INV-202706-RENT', ?, ?, '2027-06', '2027-06-01', '2027-06-03', 5000, 250, 5250, 0, 'Unpaid', 'None')
`).run(sampleLease.id, sampleLease.tenant_id);
const early = await call('/api/financials/statements/generate', { billing_period: '2027-06' });
check(early.status === 200, `June statement exists before the receipt (${early.status})`);
const trustInvoice = db.prepare("SELECT id FROM invoices WHERE invoice_number = 'INV-202706-TRUST'").get() as { id: number };
const rentInvoice = db.prepare("SELECT id FROM invoices WHERE invoice_number = 'INV-202706-RENT'").get() as { id: number };
const trustPay = await call(`/api/financials/invoices/${trustInvoice.id}/pay`, { amount: 30000, reference: 'EFT-TRUST' });
const rentPay = await call(`/api/financials/invoices/${rentInvoice.id}/pay`, { amount: 5250, reference: 'EFT-RENT' });
check(trustPay.status === 200 && rentPay.status === 200, 'both June receipts are recorded');
const june = db.prepare(
  "SELECT gross_collected, management_fee_excl_vat FROM landlord_statements WHERE landlord_id = ? AND billing_period = '2027-06'",
).get(hendrik.id) as { gross_collected: number; management_fee_excl_vat: number };
check(june.gross_collected === 15250, `pending statement adds rent and utilities only (${june.gross_collected})`);
const expectedFee = Math.round(15250 * (hendrik.commission_pct / 100) * 100) / 100;
check(june.management_fee_excl_vat === expectedFee, `commission follows the rental income (${june.management_fee_excl_vat} vs ${expectedFee})`);

const over = await call(`/api/financials/invoices/${rentInvoice.id}/pay`, { amount: 100, reference: 'EFT-OVER' });
check(over.status === 400, `a receipt above the balance is refused (${over.status})`);

const finished = db.prepare(
  "SELECT id, completed_at, quoted_amount, quote_description, final_cost, cost_responsibility, contractor_id, scheduled_date FROM maintenance_tickets WHERE ticket_code = 'MNT-2026-098'",
).get() as {
  id: number;
  completed_at: string;
  quoted_amount: number;
  quote_description: string;
  final_cost: number;
  cost_responsibility: string;
  contractor_id: number;
  scheduled_date: string;
};
const resaved = await call(`/api/maintenance/${finished.id}`, {
  status: 'Completed',
  contractor_id: finished.contractor_id,
  quoted_amount: finished.quoted_amount,
  quote_description: finished.quote_description,
  final_cost: finished.final_cost,
  cost_responsibility: finished.cost_responsibility,
  scheduled_date: finished.scheduled_date,
}, 'PUT');
const finishedAfter = db.prepare('SELECT completed_at, status FROM maintenance_tickets WHERE id = ?').get(finished.id) as {
  completed_at: string;
  status: string;
};
check(resaved.status === 200 && finishedAfter.completed_at === finished.completed_at, `resaving a finished repair keeps ${finished.completed_at} (${finishedAfter.completed_at})`);

const openTicket = db.prepare(
  "SELECT id, quoted_amount, quote_description, contractor_id, scheduled_date FROM maintenance_tickets WHERE ticket_code = 'MNT-2026-103'",
).get() as { id: number; quoted_amount: number; quote_description: string; contractor_id: number; scheduled_date: string };
const completed = await call(`/api/maintenance/${openTicket.id}`, {
  status: 'Completed',
  contractor_id: openTicket.contractor_id,
  quoted_amount: openTicket.quoted_amount,
  quote_description: openTicket.quote_description,
  final_cost: openTicket.quoted_amount,
  cost_responsibility: 'Landlord',
  scheduled_date: openTicket.scheduled_date,
}, 'PUT');
const openAfter = db.prepare('SELECT completed_at, status FROM maintenance_tickets WHERE id = ?').get(openTicket.id) as {
  completed_at: string;
  status: string;
};
check(
  completed.status === 200 && openAfter.status === 'Completed' && openAfter.completed_at.startsWith(new Date().toISOString().slice(0, 10)),
  `finishing a repair stamps today (${openAfter.status} ${openAfter.completed_at})`,
);

server.close();
console.log(problems ? `PROBLEMS ${problems}` : 'ok');
process.exit(problems ? 1 : 0);
