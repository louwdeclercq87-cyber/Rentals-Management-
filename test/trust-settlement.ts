// Trust interest must post once per month, and deposit settlement must clear
// the arrears it deducts without vacating a unit that already has a new lease.
// node --experimental-strip-types test/trust-settlement.ts
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'proppulse-trust-'));
process.env.DATA_DIR = dataDir;
process.env.NODE_ENV = 'production';

const { createApiApp } = await import('../server/app.ts');

const app = createApiApp();
const server = app.listen(0, '127.0.0.1');
await new Promise<void>((resolve) => server.once('listening', () => resolve()));
const address = server.address();
if (!address || typeof address === 'string') throw new Error('server did not bind');
const base = `http://127.0.0.1:${address.port}`;

async function call(method: string, url: string, user: number, body?: unknown) {
  const res = await fetch(base + url, {
    method,
    headers: { 'Content-Type': 'application/json', 'X-User-Id': String(user) },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await res.text();
  let json: unknown = text;
  try { json = JSON.parse(text); } catch { /* keep text */ }
  return { status: res.status, json };
}

function fail(message: string): never {
  console.error('FAIL ' + message);
  server.close();
  process.exit(1);
}

type Lease = {
  id: number;
  lease_code: string;
  unit_id: number;
  tenant_id: number;
  monthly_rent: number;
  deposit_principal: number;
  deposit_interest_accrued: number;
  status: string;
};
type Invoice = {
  id: number;
  lease_id: number;
  total_amount: number;
  amount_paid: number;
  status: string;
};

const agent = 1;

const beforeLeases = await call('GET', '/api/leases', agent);
const leases = (beforeLeases.json as { leases: Lease[] }).leases;
const invoicesSeed = await call('GET', '/api/financials/invoices', agent);
const unpaidLeaseIds = new Set(
  (invoicesSeed.json as { invoices: Invoice[] }).invoices
    .filter((inv) => inv.total_amount - inv.amount_paid > 0.01)
    .map((inv) => inv.lease_id),
);
const target = leases.find((lease) => lease.status !== 'Ended' && unpaidLeaseIds.has(lease.id))
  || leases.find((lease) => lease.status !== 'Ended');
if (!target) fail('no active lease');

const interestBefore = target.deposit_interest_accrued;
const firstAccrual = await call('POST', '/api/leases/accrue-interest', agent, {});
if (firstAccrual.status !== 200) fail('first interest accrual returned ' + firstAccrual.status);
const firstBody = firstAccrual.json as { leasesUpdated: number; totalInterestAdded: number };
if (firstBody.leasesUpdated < 1 || firstBody.totalInterestAdded <= 0) fail('first interest accrual posted nothing');

const afterFirst = await call('GET', '/api/leases', agent);
const afterFirstLease = (afterFirst.json as { leases: Lease[] }).leases.find((lease) => lease.id === target.id);
if (!afterFirstLease) fail('lease missing after first accrual');
if (afterFirstLease.deposit_interest_accrued <= interestBefore) fail('first accrual did not increase interest');

const secondAccrual = await call('POST', '/api/leases/accrue-interest', agent, {});
if (secondAccrual.status !== 200) fail('second interest accrual returned ' + secondAccrual.status);
const secondBody = secondAccrual.json as { leasesUpdated: number; totalInterestAdded: number; alreadyPosted?: boolean };
if (secondBody.leasesUpdated !== 0 || secondBody.totalInterestAdded !== 0) {
  fail('second interest accrual posted another month: ' + JSON.stringify(secondBody));
}

const afterSecond = await call('GET', '/api/leases', agent);
const afterSecondLease = (afterSecond.json as { leases: Lease[] }).leases.find((lease) => lease.id === target.id);
if (!afterSecondLease || afterSecondLease.deposit_interest_accrued !== afterFirstLease.deposit_interest_accrued) {
  fail('interest changed after a repeated monthly accrual');
}

const invoicesBefore = await call('GET', '/api/financials/invoices', agent);
const unpaid = (invoicesBefore.json as { invoices: Invoice[] }).invoices.filter(
  (inv) => inv.lease_id === target.id && inv.total_amount - inv.amount_paid > 0.01,
);

const preview = await call('GET', `/api/leases/${target.id}/settlement-preview`, agent);
if (preview.status !== 200) fail('settlement preview returned ' + preview.status);
const breakdown = (preview.json as { breakdown: { arrearsDeduction: number; inspectionDamages: number } }).breakdown;

const settled = await call('POST', `/api/leases/${target.id}/settle-deposit`, agent, {
  arrears_deduction: breakdown.arrearsDeduction,
  damages_deduction: breakdown.inspectionDamages,
  other_deduction: 0,
  payout_reference: 'TEST-SETTLE-1',
});
if (settled.status !== 200) fail('settlement returned ' + settled.status);

if (unpaid.length > 0 && breakdown.arrearsDeduction > 0) {
  const invoicesAfter = await call('GET', '/api/financials/invoices', agent);
  const stillOpen = (invoicesAfter.json as { invoices: Invoice[] }).invoices.filter(
    (inv) => inv.lease_id === target.id && inv.total_amount - inv.amount_paid > 0.01,
  );
  if (stillOpen.length > 0) fail('settlement deducted arrears but left invoices unpaid');
}

const created = await call('POST', '/api/leases', agent, {
  unit_id: target.unit_id,
  tenant_id: target.tenant_id,
  start_date: '2027-01-01',
  end_date: '2027-12-31',
  monthly_rent: target.monthly_rent,
  deposit_principal: target.deposit_principal,
});
if (created.status !== 201) fail('replacement lease returned ' + created.status);

const resettled = await call('POST', `/api/leases/${target.id}/settle-deposit`, agent, {
  arrears_deduction: 0,
  damages_deduction: 0,
  other_deduction: 0,
  payout_reference: 'TEST-SETTLE-2',
});
if (resettled.status !== 409) fail('second settlement of an ended lease returned ' + resettled.status);

const props = await call('GET', '/api/properties', agent);
const properties = (props.json as { properties?: Array<{ units?: Array<{ id: number; status: string }> }> }).properties
  || (props.json as Array<{ units?: Array<{ id: number; status: string }> }>);
let unitStatus: string | undefined;
for (const property of properties) {
  const unit = (property.units || []).find((item) => item.id === target.unit_id);
  if (unit) unitStatus = unit.status;
}
if (unitStatus !== 'Occupied') fail('replacement lease unit status is ' + unitStatus);

console.log('ok trust interest posts once per month and settlement clears arrears without vacating a re-let unit');
server.close();
fs.rmSync(dataDir, { recursive: true, force: true });
