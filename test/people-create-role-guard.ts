// Directory contact creation must not mint agency or agent logins.
// node --experimental-strip-types test/people-create-role-guard.ts
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'proppulse-people-role-'));
process.env.DATA_DIR = dataDir;
process.env.NODE_ENV = 'production';

const { createApiApp } = await import('../server/app.ts');

const app = createApiApp();
const server = app.listen(0, '127.0.0.1');
await new Promise<void>((resolve) => server.once('listening', () => resolve()));
const address = server.address();
if (!address || typeof address === 'string') throw new Error('server did not bind');
const base = `http://127.0.0.1:${address.port}`;

async function call(method: string, url: string, user: number | null, body?: unknown) {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (user !== null) headers['X-User-Id'] = String(user);
  const res = await fetch(base + url, {
    method,
    headers,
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

const agentId = 1;

const landlordCreate = await call('POST', '/api/communications/people', agentId, {
  role: 'landlord',
  name: 'Directory Landlord',
  email: 'directory.landlord@example.com',
});
if (landlordCreate.status !== 201) {
  fail(`creating a landlord returned ${landlordCreate.status}`);
}
const landlordLogin = await call('POST', '/api/auth/login', null, {
  email: 'directory.landlord@example.com',
  password: 'demo123',
  expectedRole: 'landlord',
});
if (landlordLogin.status !== 200) {
  fail(`created landlord login returned ${landlordLogin.status}`);
}

const tenantCreate = await call('POST', '/api/communications/people', agentId, {
  role: 'tenant',
  name: 'Directory Tenant',
  email: 'directory.tenant@example.com',
});
if (tenantCreate.status !== 201) {
  fail(`creating a tenant returned ${tenantCreate.status}`);
}
const tenantLogin = await call('POST', '/api/auth/login', null, {
  email: 'directory.tenant@example.com',
  password: 'demo123',
  expectedRole: 'tenant',
});
if (tenantLogin.status !== 200) {
  fail(`created tenant login returned ${tenantLogin.status}`);
}

for (const role of ['agency', 'agent']) {
  const blocked = await call('POST', '/api/communications/people', agentId, {
    role,
    name: `Escalated ${role}`,
    email: `escalated.${role}@example.com`,
  });
  if (blocked.status !== 400) {
    fail(`creating a ${role} account returned ${blocked.status}`);
  }

  const login = await call('POST', '/api/auth/login', null, {
    email: `escalated.${role}@example.com`,
    password: 'demo123',
  });
  if (login.status !== 401) {
    fail(`escalated ${role} login returned ${login.status}`);
  }
}

console.log('PASS people create role guard');
server.close();
