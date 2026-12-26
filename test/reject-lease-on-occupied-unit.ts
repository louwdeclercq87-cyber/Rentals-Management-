// A unit may have only one live lease. Creating or onboarding a second lease
// used to leave two Active tenancies, and settling one of them marked the unit
// Vacant while the other lease was still running.
// node --experimental-strip-types test/reject-lease-on-occupied-unit.ts
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'proppulse-occupied-lease-'));
process.env.DATA_DIR = dataDir;
process.env.NODE_ENV = 'production';

const { createApiApp } = await import('../server/app.ts');
const { getDb } = await import('../server/db.ts');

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

type Unit = {
  id: number;
  unit_number: string;
  status: string;
  market_rent: number;
  deposit_required: number;
  active_lease_id?: number | null;
};
type Property = { id: number; name: string; units: Unit[] };
type Lease = { id: number; unit_id: number; status: string; lease_code: string };

const agentId = 1;

const propsRes = await call('GET', '/api/properties', agentId);
if (propsRes.status !== 200) fail('could not load properties');
const properties = (propsRes.json as { properties: Property[] }).properties;
const occupied = properties.flatMap((p) => p.units).find((u) => u.status === 'Occupied' && u.active_lease_id);
const vacant = properties.flatMap((p) => p.units).find((u) => u.status === 'Vacant' && !u.active_lease_id);
if (!occupied || !vacant) fail('seed data needs one occupied unit and one vacant unit');

const occupiedCreate = await call('POST', '/api/leases', agentId, {
  unit_id: occupied.id,
  tenant_id: 4,
  start_date: '2027-01-01',
  end_date: '2027-12-31',
  monthly_rent: occupied.market_rent,
  deposit_principal: occupied.deposit_required,
});
if (occupiedCreate.status !== 409) {
  fail(`creating a lease on occupied unit ${occupied.unit_number} returned ${occupiedCreate.status}`);
}

const leasesAfterReject = await call('GET', '/api/leases', agentId);
const liveOnOccupied = ((leasesAfterReject.json as { leases: Lease[] }).leases)
  .filter((l) => l.unit_id === occupied.id && l.status !== 'Ended');
if (liveOnOccupied.length !== 1) {
  fail(`occupied unit ${occupied.unit_number} has ${liveOnOccupied.length} live leases after rejected create`);
}

const firstApp = await call('POST', '/api/applications', agentId, {
  unit_id: vacant.id,
  applicant_name: 'First Applicant',
  applicant_email: 'first.applicant@example.com',
  applicant_phone: '+27 82 000 0001',
  stage: 'Approved',
  desired_move_in: '2027-03-01',
});
const secondApp = await call('POST', '/api/applications', agentId, {
  unit_id: vacant.id,
  applicant_name: 'Second Applicant',
  applicant_email: 'second.applicant@example.com',
  applicant_phone: '+27 82 000 0002',
  stage: 'Approved',
  desired_move_in: '2027-03-01',
});
if (firstApp.status !== 201 || secondApp.status !== 201) {
  fail('could not create two applications on the vacant unit');
}
const firstAppId = (firstApp.json as { id: number }).id;
const secondAppId = (secondApp.json as { id: number }).id;

const firstOnboard = await call('POST', `/api/applications/${firstAppId}/onboard`, agentId);
if (firstOnboard.status !== 201) fail(`first onboard returned ${firstOnboard.status}`);
const secondOnboard = await call('POST', `/api/applications/${secondAppId}/onboard`, agentId);
if (secondOnboard.status !== 409) {
  fail(`second onboard onto the same unit returned ${secondOnboard.status}`);
}

const vacantCreate = await call('POST', '/api/leases', agentId, {
  unit_id: vacant.id,
  tenant_id: 4,
  start_date: '2027-01-01',
  end_date: '2027-12-31',
  monthly_rent: vacant.market_rent,
  deposit_principal: vacant.deposit_required,
});
if (vacantCreate.status !== 409) {
  fail(`creating a lease on newly onboarded unit ${vacant.unit_number} returned ${vacantCreate.status}`);
}

const refreshed = await call('GET', '/api/properties', agentId);
const openUnit = ((refreshed.json as { properties: Property[] }).properties)
  .flatMap((p) => p.units)
  .find((u) => !u.active_lease_id);
if (!openUnit) fail('expected a unit without a live lease for the successful create path');
const openCreate = await call('POST', '/api/leases', agentId, {
  unit_id: openUnit.id,
  tenant_id: 5,
  start_date: '2027-04-01',
  end_date: '2028-03-31',
  monthly_rent: openUnit.market_rent,
  deposit_principal: openUnit.deposit_required,
});
if (openCreate.status !== 201) {
  fail(`creating a lease on unit ${openUnit.unit_number} with no live lease returned ${openCreate.status}`);
}

const db = getDb();
const originalLease = db.prepare("SELECT id, unit_id FROM leases WHERE unit_id = ? AND status != 'Ended' LIMIT 1").get(occupied.id) as { id: number; unit_id: number };
db.prepare(`
  INSERT INTO leases (
    lease_code, unit_id, tenant_id, landlord_id, lease_type, start_date, end_date,
    monthly_rent, escalation_pct, due_day, deposit_principal, deposit_interest_rate,
    deposit_interest_accrued, trust_account_ref, status, special_conditions
  )
  SELECT 'LSE-TEST-DUP', unit_id, tenant_id, landlord_id, lease_type, start_date, end_date,
         monthly_rent, escalation_pct, due_day, deposit_principal, deposit_interest_rate,
         0, 'PP-TR-TEST-DUP', 'Active', 'Injected overlapping lease for settlement guard.'
  FROM leases WHERE id = ?
`).run(originalLease.id);

const settle = await call('POST', `/api/leases/${originalLease.id}/settle-deposit`, agentId, {
  arrears_deduction: 0,
  damages_deduction: 0,
  other_deduction: 0,
  payout_reference: 'TEST-OVERLAP-SETTLE',
});
if (settle.status !== 200) fail(`settlement of overlapping lease returned ${settle.status}`);

const unitAfter = db.prepare('SELECT status FROM units WHERE id = ?').get(occupied.id) as { status: string };
const remainingLive = db.prepare("SELECT COUNT(*) AS c FROM leases WHERE unit_id = ? AND status != 'Ended'").get(occupied.id) as { c: number };
if (remainingLive.c < 1) fail('settlement ended every lease on the occupied unit');
if (unitAfter.status === 'Vacant') {
  fail('settling one overlapping lease marked the unit Vacant while another live lease remained');
}

console.log('PASS occupied units reject a second lease, and settlement keeps the unit occupied while another live lease remains');
server.close();
process.exit(0);
