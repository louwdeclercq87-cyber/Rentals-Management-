// The viewing calendar feed must stay on the signed-in agent's portfolio.
// It used to return every viewing, including other agents' street addresses and prospect phones.
// node --experimental-strip-types test/calendar-feed-scope.ts
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'proppulse-calendar-feed-'));
process.env.DATA_DIR = dataDir;
process.env.NODE_ENV = 'production';

const { createApiApp } = await import('../server/app.ts');

const app = createApiApp();
const server = app.listen(0, '127.0.0.1');
await new Promise<void>((resolve) => server.once('listening', () => resolve()));
const address = server.address();
if (!address || typeof address === 'string') throw new Error('server did not bind');
const base = `http://127.0.0.1:${address.port}`;

async function call(url: string, user: number) {
  const res = await fetch(base + url, {
    headers: { 'X-User-Id': String(user) },
  });
  const text = await res.text();
  return { status: res.status, text };
}

function fail(message: string): never {
  console.error('FAIL ' + message);
  server.close();
  process.exit(1);
}

const personasRes = await fetch(base + '/api/auth/personas');
const personas = (await personasRes.json()) as {
  personas: Array<{ id: number; role: string; email: string }>;
};
const agent = personas.personas.find((p) => p.email === 'annelize@proppulse.co.za');
const otherAgent = personas.personas.find((p) => p.email === 'thabo@proppulse.co.za');
const tenant = personas.personas.find((p) => p.role === 'tenant');
const agency = personas.personas.find((p) => p.email === 'pieter@proppulse.co.za');
if (!agent || !otherAgent || !tenant || !agency) fail('seed personas missing');

const tenantFeed = await call('/api/leads/calendar.ics', tenant.id);
if (tenantFeed.status !== 403) fail('tenant calendar feed returned ' + tenantFeed.status);

const agentFeed = await call('/api/leads/calendar.ics', agent.id);
if (agentFeed.status !== 200) fail('agent calendar feed returned ' + agentFeed.status);
if (!agentFeed.text.includes('BEGIN:VEVENT')) fail('agent calendar feed had no viewings');
if (agentFeed.text.includes('Grosvenor Road') || agentFeed.text.includes('Oakwood Estate')) {
  fail('agent calendar feed included another agent\'s Bryanston viewing');
}

const otherFeed = await call('/api/leads/calendar.ics', otherAgent.id);
if (otherFeed.status !== 200) fail('second agent calendar feed returned ' + otherFeed.status);
if (otherFeed.text.includes('Beach Road') || otherFeed.text.includes('Bayview Terraces')) {
  fail('second agent calendar feed included the Cape Town agent\'s Sea Point viewing');
}

const agencyFeed = await call('/api/leads/calendar.ics', agency.id);
if (agencyFeed.status !== 200) fail('agency calendar feed returned ' + agencyFeed.status);
if (!agencyFeed.text.includes('Bayview Terraces') || !agencyFeed.text.includes('Oakwood Estate')) {
  fail('agency calendar feed missed viewings from its own portfolio');
}

console.log('PASS calendar feed stays scoped to the signed-in agent or agency');
server.close();
