// A property the agency reassigns must stay with that agent after the next startup.
// node --no-warnings test/portfolio-split.ts
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'rentals-split-'));
process.env.DATA_DIR = dir;
delete process.env.VERCEL;

const { initDb, getDb } = await import('../server/db.ts');

let problems = 0;
function check(cond: boolean, msg: string): void {
  if (!cond) {
    problems += 1;
    console.log('FAIL', msg);
  } else {
    console.log('ok', msg);
  }
}

initDb();
const db = getDb();

const annelize = db.prepare("SELECT id, name FROM users WHERE LOWER(email) = 'annelize@proppulse.co.za'").get() as { id: number; name: string };
const thabo = db.prepare("SELECT id, name FROM users WHERE LOWER(email) = 'thabo@proppulse.co.za'").get() as { id: number; name: string };

const bayview = db.prepare("SELECT id, assigned_agent_id FROM properties WHERE name = 'Bayview Terraces'").get() as { id: number; assigned_agent_id: number };
check(bayview.assigned_agent_id === annelize.id, `opening split gives Bayview Terraces to Annelize (${bayview.assigned_agent_id} vs ${annelize.id})`);

db.prepare('UPDATE properties SET assigned_agent_id = ? WHERE id = ?').run(thabo.id, bayview.id);
const viewing = db.prepare('SELECT id, agent_name FROM property_viewings WHERE property_id = ? LIMIT 1').get(bayview.id) as { id: number; agent_name: string } | undefined;
if (viewing) {
  db.prepare("UPDATE property_viewings SET agent_name = 'Cover Agent' WHERE id = ?").run(viewing.id);
}

initDb();

const bayviewAfter = db.prepare('SELECT assigned_agent_id FROM properties WHERE id = ?').get(bayview.id) as { assigned_agent_id: number };
check(bayviewAfter.assigned_agent_id === thabo.id, `restart keeps Bayview Terraces with Thabo (${bayviewAfter.assigned_agent_id} vs ${thabo.id})`);

if (viewing) {
  const viewingAfter = db.prepare('SELECT agent_name FROM property_viewings WHERE id = ?').get(viewing.id) as { agent_name: string };
  check(viewingAfter.agent_name === 'Cover Agent', `restart keeps the viewing host (${viewingAfter.agent_name})`);
} else {
  check(false, 'Bayview Terraces has a viewing to preserve');
}

const marker = db.prepare('SELECT portfolio_split_applied AS applied FROM agency_settings WHERE id = 1').get() as { applied: number };
check(Number(marker.applied) === 1, `the opening split is recorded once (${marker.applied})`);

const foundry = db.prepare("SELECT assigned_agent_id FROM properties WHERE name = 'Foundry Residential Lofts'").get() as { assigned_agent_id: number };
check(foundry.assigned_agent_id === annelize.id, 'the other Cape Town house stays with Annelize');

console.log(problems ? `PROBLEMS ${problems}` : 'ok');
process.exit(problems ? 1 : 0);
