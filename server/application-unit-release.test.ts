/**
 * Declining an application must return a unit that was held as
 * "Under Application" to "Vacant", and must leave it held while another
 * live application or an active lease still applies.
 *
 * Run: node --no-warnings server/application-unit-release.test.ts
 */
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import type { Server } from 'node:http';
import express from 'express';

process.env.DATA_DIR = mkdtempSync(path.join(tmpdir(), 'proppulse-units-'));

const { initDb } = await import('./db.ts');
const { applicationsRouter } = await import('./routes/applications.ts');
import type { AuthUser } from './middleware.ts';

function assert(cond: unknown, message: string): void {
  if (!cond) {
    console.error('FAIL:', message);
    process.exitCode = 1;
    throw new Error(message);
  }
}

const db = initDb();
const agent = db.prepare("SELECT * FROM users WHERE role = 'agent' ORDER BY id ASC LIMIT 1").get() as unknown as AuthUser;
const landlord = db.prepare("SELECT * FROM users WHERE role = 'landlord' ORDER BY id ASC LIMIT 1").get() as unknown as AuthUser;

const vacant = db.prepare(`
  SELECT u.id, u.status FROM units u
  WHERE u.status = 'Vacant'
    AND NOT EXISTS (SELECT 1 FROM applications a WHERE a.unit_id = u.id AND a.stage != 'Declined')
    AND NOT EXISTS (SELECT 1 FROM leases l WHERE l.unit_id = u.id AND l.status != 'Ended')
  ORDER BY u.id ASC LIMIT 1
`).get() as { id: number; status: string };
const occupied = db.prepare(`
  SELECT u.id FROM units u
  JOIN leases l ON l.unit_id = u.id AND l.status != 'Ended'
  WHERE u.status = 'Occupied'
  ORDER BY u.id ASC LIMIT 1
`).get() as { id: number };

assert(agent && landlord && vacant && occupied, 'seed data missing');

let currentUser = agent;
const app = express();
app.use(express.json());
app.use((req, _res, next) => {
  (req as express.Request & { currentUser?: AuthUser }).currentUser = currentUser;
  next();
});
app.use('/api/applications', applicationsRouter);

const server: Server = await new Promise((resolve) => {
  const s = app.listen(0, '127.0.0.1', () => resolve(s));
});
const address = server.address();
if (!address || typeof address === 'string') throw new Error('no port');
const base = `http://127.0.0.1:${address.port}`;

function unitStatus(id: number): string {
  return (db.prepare('SELECT status FROM units WHERE id = ?').get(id) as { status: string }).status;
}

async function createApplication(unitId: number, name: string, email: string): Promise<number> {
  const res = await fetch(`${base}/api/applications`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      unit_id: unitId,
      applicant_name: name,
      applicant_email: email,
      viewing_date: '',
      create_calendar_viewing: false,
      stage: 'Landlord Review',
    }),
  });
  const body = await res.text();
  assert(res.status === 201, `create application failed ${res.status}: ${body}`);
  return (JSON.parse(body) as { id: number }).id;
}

async function setStage(id: number, stage: string, asLandlord = false): Promise<void> {
  currentUser = asLandlord ? landlord : agent;
  const res = await fetch(`${base}/api/applications/${id}`, {
    method: 'PUT',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      stage,
      landlord_recommendation: asLandlord ? 'Declined by owner.' : undefined,
    }),
  });
  const body = await res.text();
  assert(res.ok, `update application failed ${res.status}: ${body}`);
  currentUser = agent;
}

try {
  const first = await createApplication(vacant.id, 'Nomsa Dlamini', 'nomsa.dlamini@example.co.za');
  const second = await createApplication(vacant.id, 'Pieter Naidoo', 'pieter.naidoo@example.co.za');
  assert(unitStatus(vacant.id) === 'Under Application', `create left unit ${unitStatus(vacant.id)}`);

  await setStage(first, 'Declined', true);
  assert(
    unitStatus(vacant.id) === 'Under Application',
    `declining one of two applications released the unit to ${unitStatus(vacant.id)}`,
  );

  await setStage(second, 'Declined');
  assert(unitStatus(vacant.id) === 'Vacant', `declining the last application left unit ${unitStatus(vacant.id)}`);

  const occupiedBefore = unitStatus(occupied.id);
  const occupiedApp = await createApplication(occupied.id, 'Ayesha Khan', 'ayesha.khan@example.co.za');
  assert(unitStatus(occupied.id) === occupiedBefore, `application on an occupied unit changed it to ${unitStatus(occupied.id)}`);
  await setStage(occupiedApp, 'Declined', true);
  assert(unitStatus(occupied.id) === 'Occupied', `declining an occupied unit's application left it ${unitStatus(occupied.id)}`);

  console.log('ok: declined applications release a held unit and leave occupied units alone');
} finally {
  await new Promise<void>((resolve, reject) => server.close((err) => (err ? reject(err) : resolve())));
}
