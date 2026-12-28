// A utilities-only invoice must not stop the monthly rent run from billing rent.
// The rent run used to skip any lease that already had an invoice for the period,
// so creating a municipal recovery invoice first left that tenant with no rent charge.
// node --experimental-strip-types test/rent-run-after-utility-invoice.ts
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'proppulse-rent-run-'));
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

const agent = 1;
const period = '2027-01';

const leasesRes = await call('GET', '/api/leases', agent);
const leases = (leasesRes.json as { leases: Array<{ id: number; monthly_rent: number; status: string }> }).leases
  .filter((lease) => lease.status !== 'Ended');
if (leases.length < 2) fail('need at least two active leases');
const target = leases[0];

const utility = await call('POST', '/api/financials/invoices', agent, {
  lease_id: target.id,
  billing_period: period,
  rent_amount: 0,
  utilities_electricity: 850,
  utilities_water: 420,
  utilities_refuse_sewerage: 310,
  other_charges: 0,
  other_description: 'Municipal Utilities Recovery',
});
if (utility.status !== 201) fail('utility invoice returned ' + utility.status);

const run = await call('POST', '/api/financials/rent-run', agent, { billing_period: period });
if (run.status !== 200) fail('rent run returned ' + run.status);

const invoicesRes = await call('GET', '/api/financials/invoices', agent);
const invoices = (invoicesRes.json as { invoices: Array<{ lease_id: number; billing_period: string; rent_amount: number; total_amount: number }> }).invoices
  .filter((inv) => inv.billing_period === period);

const targetInvoices = invoices.filter((inv) => inv.lease_id === target.id);
const rentInvoice = targetInvoices.find((inv) => inv.rent_amount > 0);
if (!rentInvoice) fail('rent run skipped lease ' + target.id + ' after a utilities-only invoice');
if (Math.abs(rentInvoice.rent_amount - target.monthly_rent) > 0.01) {
  fail('rent invoice amount ' + rentInvoice.rent_amount + ' did not match lease rent ' + target.monthly_rent);
}
if (!targetInvoices.some((inv) => inv.rent_amount === 0)) fail('utilities invoice disappeared');

for (const lease of leases) {
  const billed = invoices.filter((inv) => inv.lease_id === lease.id && inv.rent_amount > 0);
  if (billed.length !== 1) fail('lease ' + lease.id + ' has ' + billed.length + ' rent invoices for ' + period);
}

const rerun = await call('POST', '/api/financials/rent-run', agent, { billing_period: period });
if (rerun.status !== 200) fail('second rent run returned ' + rerun.status);
const rerunBody = rerun.json as { createdCount: number };
if (rerunBody.createdCount !== 0) fail('second rent run created ' + rerunBody.createdCount + ' invoices');

const afterRerun = await call('GET', '/api/financials/invoices', agent);
const rentCount = (afterRerun.json as { invoices: Array<{ lease_id: number; billing_period: string; rent_amount: number }> }).invoices
  .filter((inv) => inv.lease_id === target.id && inv.billing_period === period && inv.rent_amount > 0).length;
if (rentCount !== 1) fail('second rent run duplicated rent for lease ' + target.id);

console.log('ok rent run still bills rent after a utilities-only invoice');
server.close();
fs.rmSync(dataDir, { recursive: true, force: true });
