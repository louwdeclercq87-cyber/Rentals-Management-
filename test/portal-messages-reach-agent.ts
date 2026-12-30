// Tenant and landlord portal messages must reach the managing agent.
// The portal used to store those messages with no property link, so the agent inbox dropped them.
// node --experimental-strip-types test/portal-messages-reach-agent.ts
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'proppulse-portal-messages-'));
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

async function call(url: string, user: number, init: RequestInit = {}) {
  const headers = new Headers(init.headers || {});
  headers.set('X-User-Id', String(user));
  if (init.body && !headers.has('Content-Type')) headers.set('Content-Type', 'application/json');
  const res = await fetch(base + url, { ...init, headers });
  const json = await res.json().catch(() => ({}));
  return { status: res.status, json };
}

function fail(message: string): never {
  console.error('FAIL ' + message);
  server.close();
  process.exit(1);
}

const db = getDb();
const tenant = db.prepare("SELECT id FROM users WHERE email = ?").get('liam.oconnor@atlanticdev.co.za') as { id: number } | undefined;
const landlord = db.prepare("SELECT id FROM users WHERE email = ?").get('hendrik@bothatrust.co.za') as { id: number } | undefined;
if (!tenant || !landlord) fail('seed tenant or landlord missing');

const tenantAgent = db.prepare(`
  SELECT p.assigned_agent_id AS agent_id
  FROM leases l
  JOIN units un ON un.id = l.unit_id
  JOIN properties p ON p.id = un.property_id
  WHERE l.tenant_id = ? AND l.status != 'Ended'
  LIMIT 1
`).get(tenant.id) as { agent_id: number } | undefined;
const landlordAgent = db.prepare(`
  SELECT assigned_agent_id AS agent_id
  FROM properties
  WHERE landlord_id = ?
  ORDER BY id ASC
  LIMIT 1
`).get(landlord.id) as { agent_id: number } | undefined;
const otherAgent = db.prepare(`
  SELECT id FROM users
  WHERE role = 'agent' AND id != ? AND id != ?
  ORDER BY id ASC
  LIMIT 1
`).get(tenantAgent?.agent_id ?? 0, landlordAgent?.agent_id ?? 0) as { id: number } | undefined;
if (!tenantAgent || !landlordAgent || !otherAgent) fail('seed agent assignment missing');

const tenantMarker = 'Portal tenant message ' + Date.now();
const tenantSend = await call('/api/communications/messages', tenant.id, {
  method: 'POST',
  body: JSON.stringify({ thread_subject: 'General Tenancy Query', body: tenantMarker }),
});
if (tenantSend.status !== 201) fail('tenant send returned ' + tenantSend.status);

const storedTenant = db.prepare('SELECT property_id, participant_user_id, sender_user_id FROM messages WHERE body = ?').get(tenantMarker) as {
  property_id: number | null;
  participant_user_id: number;
  sender_user_id: number;
} | undefined;
if (!storedTenant) fail('tenant message was not stored');
if (!storedTenant.property_id) fail('tenant message was stored without a property link');
if (storedTenant.participant_user_id !== tenant.id || storedTenant.sender_user_id !== tenant.id) {
  fail('tenant message participant was rewritten');
}

const agentInbox = await call('/api/communications', tenantAgent.agent_id);
const agentMessages = (agentInbox.json as { messages?: Array<{ body: string }> }).messages || [];
if (!agentMessages.some((m) => m.body === tenantMarker)) fail('managing agent did not receive the tenant message');

const otherInbox = await call('/api/communications', otherAgent.id);
const otherMessages = (otherInbox.json as { messages?: Array<{ body: string }> }).messages || [];
if (otherMessages.some((m) => m.body === tenantMarker)) fail('unrelated agent received the tenant message');

const badges = await call('/api/auth/me', tenantAgent.agent_id);
const unread = Number((badges.json as { badges?: { unreadMessages?: number } }).badges?.unreadMessages || 0);
if (unread < 1) fail('managing agent unread badge did not include the tenant message');

const landlordMarker = 'Portal landlord message ' + Date.now();
const landlordSend = await call('/api/communications/messages', landlord.id, {
  method: 'POST',
  body: JSON.stringify({ thread_subject: 'Portfolio Enquiry', body: landlordMarker }),
});
if (landlordSend.status !== 201) fail('landlord send returned ' + landlordSend.status);

const landlordInbox = await call('/api/communications', landlordAgent.agent_id);
const landlordMessages = (landlordInbox.json as { messages?: Array<{ body: string }> }).messages || [];
if (!landlordMessages.some((m) => m.body === landlordMarker)) fail('managing agent did not receive the landlord message');

console.log('PASS tenant and landlord portal messages reach the managing agent');
server.close();
