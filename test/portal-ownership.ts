// Tenant and landlord write routes must not change another portal user's lease,
// inspection, application, or maintenance ticket. A renewal response also must
// not place an Active lease on notice when no offer is waiting.
// node --experimental-strip-types test/portal-ownership.ts
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'proppulse-ownership-'));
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

const agency = 10;
const landlordHendrik = 2;
const landlordSophia = 19;
const tenantLiam = 4;
const tenantThandiwe = 5;
const tenantClaire = 13;

const leasesRes = await call('GET', '/api/leases', agency);
if (leasesRes.status !== 200) fail('agency could not list leases');
const leases = (leasesRes.json as { leases: Array<Record<string, unknown>> }).leases;
const renewalLease = leases.find((l) => Number(l.tenant_id) === tenantLiam && String(l.status) === 'Renewal Offered');
const activeLease = leases.find((l) => Number(l.tenant_id) === tenantClaire && String(l.status) === 'Active');
const otherActive = leases.find((l) => Number(l.tenant_id) === tenantThandiwe && String(l.status) === 'Active');
if (!renewalLease || !activeLease || !otherActive) fail('seed leases missing for ownership checks');

const crossRenewal = await call('POST', `/api/leases/${otherActive.id}/respond-renewal`, tenantLiam, { accept: false });
if (crossRenewal.status !== 403) fail(`other tenant renewal response returned ${crossRenewal.status}`);

const activeRenewal = await call('POST', `/api/leases/${activeLease.id}/respond-renewal`, tenantClaire, { accept: true });
if (activeRenewal.status !== 409) fail(`active lease renewal response returned ${activeRenewal.status}`);

const afterGuard = await call('GET', '/api/leases', agency);
const guarded = (afterGuard.json as { leases: Array<Record<string, unknown>> }).leases;
const otherAfter = guarded.find((l) => Number(l.id) === Number(otherActive.id));
const activeAfter = guarded.find((l) => Number(l.id) === Number(activeLease.id));
if (String(otherAfter?.status) !== 'Active') fail('cross-tenant renewal mutated the other lease');
if (String(activeAfter?.status) !== 'Active') fail('active lease was placed on notice without a renewal offer');

const ownRenewal = await call('POST', `/api/leases/${renewalLease.id}/respond-renewal`, tenantLiam, { accept: true });
if (ownRenewal.status !== 200) fail(`own renewal accept returned ${ownRenewal.status}`);
const afterAccept = await call('GET', '/api/leases', agency);
const accepted = (afterAccept.json as { leases: Array<Record<string, unknown>> }).leases.find((l) => Number(l.id) === Number(renewalLease.id));
if (String(accepted?.status) !== 'Active') fail('own renewal accept did not activate the lease');

const inspectionsRes = await call('GET', '/api/inspections', agency);
const inspections = (inspectionsRes.json as { inspections: Array<Record<string, unknown>> }).inspections;
const foreignInspection = inspections.find((i) => String(i.tenant_name) === 'Thandiwe Mokoena' && String(i.status) === 'Awaiting Tenant Sign-Off');
if (!foreignInspection) fail('seed inspection awaiting Thandiwe sign-off is missing');
const crossSign = await call('POST', `/api/inspections/${foreignInspection.id}/tenant-sign`, tenantLiam, {
  tenant_overall_comment: 'forged by other tenant',
});
if (crossSign.status !== 403) fail(`cross-tenant inspection sign returned ${crossSign.status}`);
const ownSign = await call('POST', `/api/inspections/${foreignInspection.id}/tenant-sign`, tenantThandiwe, {
  tenant_overall_comment: 'Signed by the occupying tenant.',
});
if (ownSign.status !== 200) fail(`own inspection sign returned ${ownSign.status}`);

const appsRes = await call('GET', '/api/applications', landlordHendrik);
const apps = (appsRes.json as { applications: Array<Record<string, unknown>> }).applications;
const foreignApp = apps.find((a) => String(a.stage) !== 'Declined' && String(a.stage) !== 'Onboarded');
if (!foreignApp) fail('Hendrik has no open application to protect');
const crossApp = await call('PUT', `/api/applications/${foreignApp.id}`, landlordSophia, {
  stage: 'Declined',
  landlord_recommendation: 'Declined by unrelated owner',
});
if (crossApp.status !== 404) fail(`cross-landlord application update returned ${crossApp.status}`);
const appsAfterCross = await call('GET', '/api/applications', landlordHendrik);
const stillOpen = (appsAfterCross.json as { applications: Array<Record<string, unknown>> }).applications.find((a) => Number(a.id) === Number(foreignApp.id));
if (String(stillOpen?.stage) === 'Declined') fail('unrelated landlord declined another owner application');
const ownApp = await call('PUT', `/api/applications/${foreignApp.id}`, landlordHendrik, {
  stage: 'Declined',
  landlord_recommendation: 'Declined by owner.',
});
if (ownApp.status !== 200) fail(`own application decline returned ${ownApp.status}`);

const ticketsRes = await call('GET', '/api/maintenance', landlordHendrik);
const tickets = (ticketsRes.json as { tickets: Array<Record<string, unknown>> }).tickets;
const foreignTicket = tickets.find((t) => String(t.status) !== 'Completed');
if (!foreignTicket) fail('Hendrik has no open maintenance ticket to protect');
const beforeStatus = String(foreignTicket.status);
const crossTicket = await call('POST', `/api/maintenance/${foreignTicket.id}/landlord-decision`, landlordSophia, {
  decision: 'Approved',
  landlord_notes: 'forged approval',
});
if (crossTicket.status !== 403) fail(`cross-landlord maintenance decision returned ${crossTicket.status}`);
const ticketsAfter = await call('GET', '/api/maintenance', landlordHendrik);
const unchanged = (ticketsAfter.json as { tickets: Array<Record<string, unknown>> }).tickets.find((t) => Number(t.id) === Number(foreignTicket.id));
if (String(unchanged?.status) !== beforeStatus) fail('unrelated landlord changed another owner maintenance ticket');

console.log('PASS portal ownership checks');
server.close();
process.exit(0);
