// A payment larger than the invoice balance must not be recorded.
// The extra used to raise amount_paid and, while a landlord statement was
// still pending, gross_collected, so the owner was paid money that was never owed.
// node --experimental-strip-types test/invoice-overpay.ts
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'proppulse-overpay-'));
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
const invoicesRes = await call('GET', '/api/financials/invoices', agent);
const invoices = (invoicesRes.json as { invoices: Array<{ id: number; total_amount: number; amount_paid: number; status: string; billing_period: string; tenant_id: number }> }).invoices;
const open = invoices.find((inv) => inv.total_amount - inv.amount_paid > 0.01);
if (!open) fail('no open invoice to pay');

const beforeStmt = await call('GET', '/api/financials/statements', agent);
const pending = (beforeStmt.json as { statements: Array<{ id: number; billing_period: string; gross_collected: number; status: string }> }).statements
  .find((stmt) => stmt.billing_period === open.billing_period && stmt.status === 'Pending Payout');

const remaining = Math.round((open.total_amount - open.amount_paid) * 100) / 100;
const overpay = await call('POST', `/api/financials/invoices/${open.id}/pay`, agent, { amount: remaining + 1000, method: 'EFT', reference: 'OVERPAY' });
if (overpay.status !== 400) fail('overpay returned ' + overpay.status);

const afterOver = await call('GET', '/api/financials/invoices', agent);
const kept = (afterOver.json as { invoices: Array<{ id: number; amount_paid: number; status: string }> }).invoices.find((inv) => inv.id === open.id);
if (!kept || kept.amount_paid !== open.amount_paid || kept.status !== open.status) fail('invoice changed after a rejected overpay');

if (pending) {
  const stmtAfter = await call('GET', '/api/financials/statements', agent);
  const same = (stmtAfter.json as { statements: Array<{ id: number; gross_collected: number }> }).statements.find((stmt) => stmt.id === pending.id);
  if (!same || same.gross_collected !== pending.gross_collected) fail('pending statement gross changed after a rejected overpay');
}

const partial = Math.min(100, remaining);
const paid = await call('POST', `/api/financials/invoices/${open.id}/pay`, agent, { amount: partial, method: 'EFT', reference: 'PARTIAL' });
if (paid.status !== 200) fail('partial payment within the balance returned ' + paid.status);
const paidBody = paid.json as { amount_paid: number };
if (Math.abs(paidBody.amount_paid - (open.amount_paid + partial)) > 0.001) fail('partial payment recorded ' + paidBody.amount_paid);

const settle = await call('POST', `/api/financials/invoices/${open.id}/pay`, agent, { method: 'EFT', reference: 'BALANCE' });
if (settle.status !== 200) fail('paying the remaining balance returned ' + settle.status);
const settled = (settle.json as { status: string; amount_paid: number });
if (settled.status !== 'Paid' || Math.abs(settled.amount_paid - open.total_amount) > 0.02) fail('balance payment left ' + settled.amount_paid + ' / ' + settled.status);

const again = await call('POST', `/api/financials/invoices/${open.id}/pay`, agent, { amount: 50, method: 'EFT', reference: 'AGAIN' });
if (again.status !== 400) fail('second payment on a settled invoice returned ' + again.status);

console.log('ok invoice payments cannot exceed the outstanding balance');
server.close();
fs.rmSync(dataDir, { recursive: true, force: true });
