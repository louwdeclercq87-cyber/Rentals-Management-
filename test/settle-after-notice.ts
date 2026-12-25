// Deposit settlement must not end a live tenancy. Notice to vacate comes first.
// node --experimental-strip-types test/settle-after-notice.ts
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'proppulse-settle-notice-'));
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
  status: string;
};
type Property = {
  units: Array<{ id: number; status: string; active_lease_id: number | null }>;
};

const agent = 1;
const listed = await call('GET', '/api/leases', agent);
const leases = (listed.json as { leases: Lease[] }).leases;
const target = leases.find((lease) => lease.status === 'Active' || lease.status === 'Renewal Offered' || lease.status === 'Expiring Soon');
if (!target) fail('no live lease to settle');

const blocked = await call('POST', `/api/leases/${target.id}/settle-deposit`, agent, {
  arrears_deduction: 0,
  damages_deduction: 0,
  other_deduction: 0,
  payout_reference: 'BLOCK-ACTIVE',
});
if (blocked.status !== 409) fail('settling a live lease returned ' + blocked.status + ' instead of 409');

const afterBlock = await call('GET', '/api/leases', agent);
const stillLive = (afterBlock.json as { leases: Lease[] }).leases.find((lease) => lease.id === target.id);
if (!stillLive || stillLive.status === 'Ended') fail('blocked settlement still ended the lease');

const propsBefore = await call('GET', '/api/properties', agent);
const unitBefore = (propsBefore.json as { properties: Property[] }).properties
  .flatMap((property) => property.units)
  .find((unit) => unit.id === target.unit_id);
if (!unitBefore || unitBefore.status !== 'Occupied') fail('blocked settlement vacated the unit');

const noticed = await call('POST', `/api/leases/${target.id}/terminate-notice`, agent, {});
if (noticed.status !== 200) fail('logging notice returned ' + noticed.status);

const settled = await call('POST', `/api/leases/${target.id}/settle-deposit`, agent, {
  arrears_deduction: 0,
  damages_deduction: 0,
  other_deduction: 0,
  payout_reference: 'AFTER-NOTICE',
});
if (settled.status !== 200) fail('settlement after notice returned ' + settled.status);

const afterSettle = await call('GET', '/api/leases', agent);
const ended = (afterSettle.json as { leases: Lease[] }).leases.find((lease) => lease.id === target.id);
if (!ended || ended.status !== 'Ended') fail('settlement after notice did not end the lease');

const propsAfter = await call('GET', '/api/properties', agent);
const unitAfter = (propsAfter.json as { properties: Property[] }).properties
  .flatMap((property) => property.units)
  .find((unit) => unit.id === target.unit_id);
if (!unitAfter || unitAfter.status !== 'Vacant') fail('settlement after notice did not vacate the unit');

console.log('PASS settle-after-notice');
server.close();
