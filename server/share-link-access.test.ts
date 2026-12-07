import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import express from 'express';

const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'proppulse-share-'));
process.env.DATA_DIR = dataDir;

const { initDb, getDb } = await import('./db.ts');
const { seedAgencyPortal } = await import('./seed.ts');
const { shareLinksRouter } = await import('./routes/shareLinks.ts');

initDb();

const app = express();
app.use(express.json());
app.use('/api/share-links', shareLinksRouter);
const server = app.listen(0, '127.0.0.1');
await new Promise<void>((resolve, reject) => {
  server.once('listening', () => resolve());
  server.once('error', reject);
});
const address = server.address();
if (!address || typeof address === 'string') {
  throw new Error('Test server did not bind a port');
}
const base = `http://127.0.0.1:${address.port}`;

async function api(method: string, urlPath: string, body?: unknown): Promise<{ status: number; json: Record<string, unknown> }> {
  const res = await fetch(`${base}${urlPath}`, {
    method,
    headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  return { status: res.status, json: await res.json() as Record<string, unknown> };
}

const REQUIRED_DOCS = [
  'Certified South African ID / Passport',
  '3 Months Latest Bank Statements',
  '3 Months Latest Payslips / Proof of Income',
  'Proof of Current Residential Address (FICA)',
  'Signed TPN Credit Check Consent Form',
];

test('public invite cannot take over staff, and saved agent terms survive reseed', async () => {
  const db = getDb();
  const agent = db.prepare(`
    SELECT id, phone, id_or_reg_number, fica_status, agent_split_pct, monthly_target, ffc_expiry_date
    FROM users WHERE email = 'annelize@proppulse.co.za'
  `).get() as {
    id: number;
    phone: string;
    id_or_reg_number: string;
    fica_status: string;
    agent_split_pct: number;
    monthly_target: number;
    ffc_expiry_date: string;
  };
  assert.equal(Number(agent.agent_split_pct), 65);
  assert.equal(Number(agent.monthly_target), 10000);
  assert.equal(agent.ffc_expiry_date, '2027-08-31');

  db.prepare(`
    UPDATE users
    SET agent_split_pct = 50, monthly_target = 22000, ffc_expiry_date = '2028-03-01', branch = 'Durban'
    WHERE id = ?
  `).run(agent.id);
  seedAgencyPortal(db);
  const kept = db.prepare(`
    SELECT agent_split_pct, monthly_target, ffc_expiry_date, branch
    FROM users WHERE id = ?
  `).get(agent.id) as { agent_split_pct: number; monthly_target: number; ffc_expiry_date: string; branch: string };
  assert.equal(Number(kept.agent_split_pct), 50);
  assert.equal(Number(kept.monthly_target), 22000);
  assert.equal(kept.ffc_expiry_date, '2028-03-01');
  assert.equal(kept.branch, 'Durban');

  const property = db.prepare('SELECT id, street_address FROM properties LIMIT 1').get() as { id: number; street_address: string };
  const token = 'pp-testinvite';
  db.prepare(`
    INSERT INTO property_share_links (token, property_id, created_by_agent_id, created_by_name)
    VALUES (?, ?, ?, 'Annelize van der Merwe')
  `).run(token, property.id, agent.id);

  const hijack = await api('POST', `/api/share-links/public/${token}/register`, {
    full_name: 'Someone Else',
    email: 'annelize@proppulse.co.za',
    phone: '+27 00 000 0000',
    password: 'demo123',
    id_number: 'FORGED-ID',
    employer_name: 'Attacker',
    monthly_net_income: 1,
  });
  assert.equal(hijack.status, 409);
  const agentAfter = db.prepare('SELECT phone, id_or_reg_number, fica_status FROM users WHERE id = ?').get(agent.id) as {
    phone: string;
    id_or_reg_number: string;
    fica_status: string;
  };
  assert.equal(agentAfter.phone, agent.phone);
  assert.equal(agentAfter.id_or_reg_number, agent.id_or_reg_number);
  assert.equal(agentAfter.fica_status, agent.fica_status);

  const byUserId = await api('GET', `/api/share-links/public/${token}?userId=${agent.id}`);
  assert.equal(byUserId.status, 200);
  assert.equal(byUserId.json.account, null);
  assert.equal(byUserId.json.fullPropertyDetails, null);
  const publicBody = JSON.stringify(byUserId.json);
  assert.equal(publicBody.includes('monthly_net_income'), false);
  assert.equal(publicBody.includes(agent.id_or_reg_number), false);
  assert.equal(publicBody.includes(property.street_address), false);

  const forgedDoc = await api('POST', `/api/share-links/public/${token}/submit-doc`, {
    user_id: agent.id,
    doc_name: REQUIRED_DOCS[0],
    file_name: 'forged.pdf',
  });
  assert.equal(forgedDoc.status, 401);
  const fica = db.prepare('SELECT fica_status FROM users WHERE id = ?').get(agent.id) as { fica_status: string };
  assert.equal(fica.fica_status, agent.fica_status);

  const created = await api('POST', `/api/share-links/public/${token}/register`, {
    full_name: 'Ayesha Patel',
    email: 'ayesha.patel@example.co.za',
    phone: '+27 82 100 2000',
    password: 'prospect123',
    id_number: '9001014800084',
  });
  assert.equal(created.status, 201);
  const accessToken = String(created.json.accessToken || '');
  assert.ok(accessToken.length >= 32);
  const createdUser = created.json.user as { id: number };
  const stillHidden = await api('GET', `/api/share-links/public/${token}?userId=${createdUser.id}`);
  assert.equal(stillHidden.json.account, null);

  const signedIn = await api('GET', `/api/share-links/public/${token}?accessToken=${encodeURIComponent(accessToken)}`);
  const account = signedIn.json.account as { name: string; monthly_net_income?: number } | null;
  assert.equal(account?.name, 'Ayesha Patel');
  assert.equal(account?.monthly_net_income, undefined);

  for (const docName of REQUIRED_DOCS) {
    const submitted = await api('POST', `/api/share-links/public/${token}/submit-doc`, {
      accessToken,
      doc_name: docName,
      file_name: 'pack.pdf',
    });
    assert.equal(submitted.status, 200);
  }
  const unlocked = await api('GET', `/api/share-links/public/${token}?accessToken=${encodeURIComponent(accessToken)}`);
  const progress = unlocked.json.checklistProgress as { accessGranted: boolean };
  const details = unlocked.json.fullPropertyDetails as { street_address: string } | null;
  assert.equal(progress.accessGranted, true);
  assert.equal(details?.street_address, property.street_address);
  const agentFica = db.prepare('SELECT fica_status FROM users WHERE id = ?').get(agent.id) as { fica_status: string };
  assert.equal(agentFica.fica_status, agent.fica_status);
});

test.after(() => {
  server.close();
});
