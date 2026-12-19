// An agent must not change another agent's assigned property, unit, or application.
// The list screens already hide those records; the write routes used to accept the id anyway.
// node --experimental-strip-types test/agent-write-scope.ts
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'proppulse-scope-'));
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

const annelize = 1;
const thabo = 11;
const agency = 10;

const mine = await call('GET', '/api/properties', annelize);
const theirs = await call('GET', '/api/properties', thabo);
const mineProps = (mine.json as { properties: Array<{ id: number; commission_pct: number; access_notes: string; units: Array<{ id: number; market_rent: number }> }> }).properties;
const theirProps = (theirs.json as { properties: Array<{ id: number }> }).properties;
const target = mineProps[0];
if (!target) fail('Annelize has no assigned property');
if (theirProps.some((p) => p.id === target.id)) fail('Thabo can already see Annelize property ' + target.id);

const blocked = await call('PUT', `/api/properties/${target.id}`, thabo, { commission_pct: 1, access_notes: 'rewritten by another agent' });
if (blocked.status !== 403) fail('cross-agent property update returned ' + blocked.status);

const unit = target.units[0];
const unitBlocked = await call('PUT', `/api/properties/units/${unit.id}`, thabo, { market_rent: 1 });
if (unitBlocked.status !== 403) fail('cross-agent unit update returned ' + unitBlocked.status);

const apps = await call('GET', '/api/applications', annelize);
const application = (apps.json as { applications: Array<{ id: number; stage: string }> }).applications[0];
if (!application) fail('Annelize has no application');
const appBlocked = await call('PUT', `/api/applications/${application.id}`, thabo, { stage: 'Declined', agent_notes: 'declined by other agent' });
if (appBlocked.status !== 403) fail('cross-agent application update returned ' + appBlocked.status);

const after = await call('GET', '/api/properties', annelize);
const kept = (after.json as { properties: Array<{ id: number; commission_pct: number; access_notes: string; units: Array<{ id: number; market_rent: number }> }> }).properties.find((p) => p.id === target.id);
if (!kept || kept.commission_pct !== target.commission_pct || kept.access_notes !== target.access_notes) fail('property changed after a blocked write');
const keptUnit = kept.units.find((u) => u.id === unit.id);
if (!keptUnit || keptUnit.market_rent !== unit.market_rent) fail('unit rent changed after a blocked write');

const appsAfter = await call('GET', '/api/applications', annelize);
const keptApp = (appsAfter.json as { applications: Array<{ id: number; stage: string }> }).applications.find((a) => a.id === application.id);
if (!keptApp || keptApp.stage !== application.stage) fail('application stage changed after a blocked write');

const own = await call('PUT', `/api/properties/${target.id}`, annelize, { access_notes: target.access_notes || 'kept by the assigned agent' });
if (own.status !== 200) fail('assigned agent could not update their own property: ' + own.status);

const agencyWrite = await call('PUT', `/api/properties/${target.id}`, agency, { commission_pct: target.commission_pct });
if (agencyWrite.status !== 200) fail('agency could not update a property: ' + agencyWrite.status);

console.log('ok agent writes stay on assigned properties');
server.close();
fs.rmSync(dataDir, { recursive: true, force: true });
