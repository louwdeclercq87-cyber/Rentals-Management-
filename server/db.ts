import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { createSchema } from './schema.ts';
import { seedDatabase, seedLeadsAndViewings, seedAgencyPortal, seedAdditionalResidentialHouses, seedResidentialHouseLandlords, seedMarketingData, seedAgentWorkLogs, seedFormsDatabases, balanceAgentPropertyAssignments, seedVerifiedDemoLandlord, seedVerifiedDemoTenant, seedSeeffHermanusAgency } from './seed.ts';

const DATA_DIR = process.env.DATA_DIR
  ? path.resolve(process.env.DATA_DIR)
  : process.env.VERCEL
  ? path.join(os.tmpdir(), 'proppulse-data')
  : path.resolve(process.cwd(), 'data');
const DB_PATH = path.join(DATA_DIR, 'rentals.db');

let dbInstance: DatabaseSync | null = null;

export function getDb(): DatabaseSync {
  if (!dbInstance) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    dbInstance = new DatabaseSync(DB_PATH);
    dbInstance.exec('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;');
  }
  return dbInstance;
}

function migrateLeadsAndViewings(db: DatabaseSync): void {
  const leadCols = db.prepare('PRAGMA table_info(leads)').all() as Array<{ name: string }>;
  if (!leadCols.some((c) => c.name === 'temperature')) {
    db.exec("ALTER TABLE leads ADD COLUMN temperature TEXT NOT NULL DEFAULT 'Warm' CHECK(temperature IN ('Hot', 'Warm', 'Cold'));");
    db.exec("UPDATE leads SET temperature = 'Cold' WHERE status = 'Cold / Lost';");
    db.exec("UPDATE leads SET temperature = 'Hot' WHERE id IN (SELECT lead_id FROM property_viewings WHERE interest_level = 'Hot' AND lead_id IS NOT NULL);");
  }

  const pvCols = db.prepare('PRAGMA table_info(property_viewings)').all() as Array<{ name: string }>;
  if (!pvCols.some((c) => c.name === 'prospect_name')) {
    db.exec('PRAGMA foreign_keys = OFF;');
    db.exec(`
      CREATE TABLE property_viewings_new (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        lead_id INTEGER REFERENCES leads(id) ON DELETE CASCADE,
        prospect_name TEXT NOT NULL DEFAULT '',
        prospect_phone TEXT NOT NULL DEFAULT '',
        prospect_email TEXT NOT NULL DEFAULT '',
        prospect_source TEXT NOT NULL DEFAULT 'Property24',
        property_id INTEGER NOT NULL REFERENCES properties(id) ON DELETE CASCADE,
        unit_id INTEGER REFERENCES units(id) ON DELETE SET NULL,
        agent_name TEXT NOT NULL DEFAULT 'Annelize van der Merwe',
        viewing_date TEXT NOT NULL,
        status TEXT NOT NULL DEFAULT 'Scheduled' CHECK(status IN ('Scheduled', 'Attended', 'No-Show', 'Cancelled', 'Rescheduled')),
        interest_level TEXT NOT NULL DEFAULT 'Pending' CHECK(interest_level IN ('Hot', 'Warm', 'Cold', 'Lukewarm', 'Not Interested', 'Pending')),
        feedback TEXT NOT NULL DEFAULT '',
        follow_up_action TEXT NOT NULL DEFAULT '',
        created_at TEXT NOT NULL DEFAULT (datetime('now'))
      );
      INSERT INTO property_viewings_new (
        id, lead_id, property_id, unit_id, agent_name, viewing_date, status, interest_level, feedback, follow_up_action, created_at
      )
      SELECT id, lead_id, property_id, unit_id, agent_name, viewing_date, status, interest_level, feedback, follow_up_action, created_at
      FROM property_viewings;
      DROP TABLE property_viewings;
      ALTER TABLE property_viewings_new RENAME TO property_viewings;
    `);
    db.exec('PRAGMA foreign_keys = ON;');
  }
}

function migrateAgencySchema(db: DatabaseSync): void {
  const userCols = db.prepare('PRAGMA table_info(users)').all() as Array<{ name: string }>;
  if (!userCols.some((c) => c.name === 'branch')) {
    db.exec('PRAGMA foreign_keys = OFF;');
    db.exec(`
      CREATE TABLE users_new (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        role TEXT NOT NULL CHECK(role IN ('agency', 'agent', 'landlord', 'tenant')),
        name TEXT NOT NULL,
        email TEXT NOT NULL UNIQUE,
        password TEXT NOT NULL DEFAULT 'demo123',
        phone TEXT NOT NULL DEFAULT '',
        id_or_reg_number TEXT NOT NULL DEFAULT '',
        fica_status TEXT NOT NULL DEFAULT 'Verified',
        avatar_initials TEXT NOT NULL DEFAULT 'PP',
        entity_name TEXT NOT NULL DEFAULT '',
        tax_reference TEXT NOT NULL DEFAULT '',
        bank_name TEXT NOT NULL DEFAULT '',
        bank_account_masked TEXT NOT NULL DEFAULT '',
        commission_pct REAL NOT NULL DEFAULT 8.0,
        maintenance_auto_approve_limit REAL NOT NULL DEFAULT 2500.0,
        employer_or_business TEXT NOT NULL DEFAULT '',
        monthly_net_income REAL NOT NULL DEFAULT 0,
        emergency_contact_name TEXT NOT NULL DEFAULT '',
        emergency_contact_phone TEXT NOT NULL DEFAULT '',
        branch TEXT NOT NULL DEFAULT 'Cape Town',
        agent_split_pct REAL NOT NULL DEFAULT 60.0,
        monthly_target REAL NOT NULL DEFAULT 15000.0,
        ffc_expiry_date TEXT NOT NULL DEFAULT '2026-12-31',
        created_at TEXT NOT NULL DEFAULT (datetime('now'))
      );
      INSERT INTO users_new (
        id, role, name, email, password, phone, id_or_reg_number, fica_status, avatar_initials,
        entity_name, tax_reference, bank_name, bank_account_masked, commission_pct,
        maintenance_auto_approve_limit, employer_or_business, monthly_net_income,
        emergency_contact_name, emergency_contact_phone, created_at
      )
      SELECT id, role, name, email, password, phone, id_or_reg_number, fica_status, avatar_initials,
             entity_name, tax_reference, bank_name, bank_account_masked, commission_pct,
             maintenance_auto_approve_limit, employer_or_business, monthly_net_income,
             emergency_contact_name, emergency_contact_phone, created_at
      FROM users;
      DROP TABLE users;
      ALTER TABLE users_new RENAME TO users;
    `);
    db.exec('PRAGMA foreign_keys = ON;');
  }

  const propCols = db.prepare('PRAGMA table_info(properties)').all() as Array<{ name: string }>;
  if (!propCols.some((c) => c.name === 'assigned_agent_id')) {
    db.exec('ALTER TABLE properties ADD COLUMN assigned_agent_id INTEGER REFERENCES users(id);');
  }
}

function migrateViewingApplicationLinks(db: DatabaseSync): void {
  const appCols = db.prepare('PRAGMA table_info(applications)').all() as Array<{ name: string }>;
  if (!appCols.some((c) => c.name === 'lead_id')) {
    db.exec('ALTER TABLE applications ADD COLUMN lead_id INTEGER REFERENCES leads(id) ON DELETE SET NULL;');
  }
  if (!appCols.some((c) => c.name === 'viewing_id')) {
    db.exec('ALTER TABLE applications ADD COLUMN viewing_id INTEGER REFERENCES property_viewings(id) ON DELETE SET NULL;');
  }

  const pvCols = db.prepare('PRAGMA table_info(property_viewings)').all() as Array<{ name: string }>;
  if (!pvCols.some((c) => c.name === 'application_id')) {
    db.exec('ALTER TABLE property_viewings ADD COLUMN application_id INTEGER REFERENCES applications(id) ON DELETE SET NULL;');
  }

  // Backfill bidirectional links for any existing applications & viewings that match by applicant/lead name or email
  const unlinkedApps = db.prepare('SELECT id, unit_id, applicant_name, applicant_email, viewing_date FROM applications WHERE viewing_id IS NULL').all() as Array<{
    id: number;
    unit_id: number;
    applicant_name: string;
    applicant_email: string;
    viewing_date: string;
  }>;

  for (const app of unlinkedApps) {
    const match = db.prepare(`
      SELECT pv.id AS viewing_id, pv.lead_id
      FROM property_viewings pv
      LEFT JOIN leads ld ON ld.id = pv.lead_id
      WHERE (
        LOWER(COALESCE(ld.email, pv.prospect_email)) = LOWER(?)
        OR LOWER(COALESCE(ld.full_name, pv.prospect_name)) = LOWER(?)
      )
      ORDER BY CASE WHEN pv.unit_id = ? THEN 1 ELSE 2 END, pv.viewing_date DESC
      LIMIT 1
    `).get(app.applicant_email, app.applicant_name, app.unit_id) as { viewing_id: number; lead_id: number | null } | undefined;

    if (match) {
      db.prepare('UPDATE applications SET viewing_id = ?, lead_id = COALESCE(lead_id, ?) WHERE id = ?').run(match.viewing_id, match.lead_id, app.id);
      db.prepare('UPDATE property_viewings SET application_id = COALESCE(application_id, ?) WHERE id = ?').run(app.id, match.viewing_id);
    }
  }
}

function migrateFormsGoogleDrive(db: DatabaseSync): void {
  const personalCols = db.prepare('PRAGMA table_info(agent_personal_forms)').all() as Array<{ name: string }>;
  if (!personalCols.some((c) => c.name === 'google_drive_url')) {
    db.exec("ALTER TABLE agent_personal_forms ADD COLUMN google_drive_url TEXT NOT NULL DEFAULT '';");
  }
  if (!personalCols.some((c) => c.name === 'google_drive_file_id')) {
    db.exec("ALTER TABLE agent_personal_forms ADD COLUMN google_drive_file_id TEXT NOT NULL DEFAULT '';");
  }
  if (!personalCols.some((c) => c.name === 'google_drive_synced_at')) {
    db.exec("ALTER TABLE agent_personal_forms ADD COLUMN google_drive_synced_at TEXT NOT NULL DEFAULT '';");
  }

  const agencyCols = db.prepare('PRAGMA table_info(agency_forms)').all() as Array<{ name: string }>;
  if (!agencyCols.some((c) => c.name === 'google_drive_url')) {
    db.exec("ALTER TABLE agency_forms ADD COLUMN google_drive_url TEXT NOT NULL DEFAULT '';");
  }
  if (!agencyCols.some((c) => c.name === 'google_drive_file_id')) {
    db.exec("ALTER TABLE agency_forms ADD COLUMN google_drive_file_id TEXT NOT NULL DEFAULT '';");
  }
  if (!agencyCols.some((c) => c.name === 'google_drive_synced_at')) {
    db.exec("ALTER TABLE agency_forms ADD COLUMN google_drive_synced_at TEXT NOT NULL DEFAULT '';");
  }

  const llFormCols = db.prepare('PRAGMA table_info(landlord_onboarding_forms)').all() as Array<{ name: string }>;
  if (llFormCols.length > 0 && !llFormCols.some((c) => c.name === 'assigned_agent_id')) {
    db.exec('ALTER TABLE landlord_onboarding_forms ADD COLUMN assigned_agent_id INTEGER REFERENCES users(id) ON DELETE SET NULL;');
  }
}

function migrateLeaseTrust(db: DatabaseSync): void {
  const cols = db.prepare('PRAGMA table_info(leases)').all() as Array<{ name: string }>;
  if (cols.length > 0 && !cols.some((c) => c.name === 'deposit_interest_last_accrued_period')) {
    db.exec("ALTER TABLE leases ADD COLUMN deposit_interest_last_accrued_period TEXT NOT NULL DEFAULT '';");
  }
}

function migrateMultiAgency(db: DatabaseSync): void {
  const tablesToCheck = ['users', 'properties', 'leads', 'agency_forms', 'contractors'];
  for (const tbl of tablesToCheck) {
    const cols = db.prepare(`PRAGMA table_info(${tbl})`).all() as Array<{ name: string }>;
    if (cols.length > 0 && !cols.some((c) => c.name === 'agency_id')) {
      db.exec(`ALTER TABLE ${tbl} ADD COLUMN agency_id INTEGER NOT NULL DEFAULT 1;`);
    }
  }

  // Remove legacy CHECK(id = 1) on agency_settings so multiple agencies (e.g. Seeff Hermanus id=2) can coexist
  const ddl = db.prepare("SELECT sql FROM sqlite_master WHERE type = 'table' AND name = 'agency_settings'").get() as { sql?: string } | undefined;
  if (ddl?.sql && ddl.sql.includes('CHECK(id = 1)')) {
    db.exec(`
      CREATE TABLE agency_settings_new (
        id INTEGER PRIMARY KEY,
        agency_name TEXT NOT NULL DEFAULT 'PropPulse Property Management (Pty) Ltd',
        trading_as TEXT NOT NULL DEFAULT 'PropPulse SA',
        ppra_ffc_number TEXT NOT NULL DEFAULT 'FFC-2026-88412',
        ppra_ffc_expiry TEXT NOT NULL DEFAULT '2026-12-31',
        vat_number TEXT NOT NULL DEFAULT '4091827364',
        trust_bank_name TEXT NOT NULL DEFAULT 'First National Bank (FNB)',
        trust_account_number TEXT NOT NULL DEFAULT '6289-4410-7741 (Sec 54 Trust)',
        default_commission_pct REAL NOT NULL DEFAULT 8.5,
        default_escalation_pct REAL NOT NULL DEFAULT 8.0,
        default_auto_approve_limit REAL NOT NULL DEFAULT 2500.0,
        headquarters TEXT NOT NULL DEFAULT 'Cape Town & Johannesburg',
        principal_email TEXT NOT NULL DEFAULT 'pieter@proppulse.co.za',
        updated_at TEXT NOT NULL DEFAULT (datetime('now'))
      );
      INSERT INTO agency_settings_new SELECT * FROM agency_settings;
      DROP TABLE agency_settings;
      ALTER TABLE agency_settings_new RENAME TO agency_settings;
    `);
  }
}

export function initDb(): DatabaseSync {
  const db = getDb();
  createSchema(db);
  migrateAgencySchema(db);
  migrateLeadsAndViewings(db);
  migrateViewingApplicationLinks(db);
  migrateFormsGoogleDrive(db);
  migrateLeaseTrust(db);
  migrateMultiAgency(db);
  const countRow = db.prepare('SELECT COUNT(*) AS count FROM users').get() as { count: number };
  if (countRow.count === 0) {
    seedDatabase(db);
    migrateViewingApplicationLinks(db);
  } else {
    seedLeadsAndViewings(db);
    seedAgencyPortal(db);
    seedAdditionalResidentialHouses(db);
    seedResidentialHouseLandlords(db);
    seedMarketingData(db);
    seedAgentWorkLogs(db);
    seedFormsDatabases(db);
    balanceAgentPropertyAssignments(db);
    seedVerifiedDemoLandlord(db);
    seedVerifiedDemoTenant(db);
    seedSeeffHermanusAgency(db);
    migrateViewingApplicationLinks(db);
  }
  return db;
}

export function resetDemoDb(): DatabaseSync {
  const db = getDb();
  db.exec('PRAGMA foreign_keys = OFF;');
  const tables = [
    'activity_logs',
    'maintenance_quotes',
    'agent_invitations',
    'tenant_onboarding_forms',
    'landlord_onboarding_forms',
    'google_drive_connections',
    'agency_forms',
    'agent_personal_forms',
    'prospect_doc_submissions',
    'property_share_links',
    'agent_work_logs',
    'marketing_posts',
    'social_accounts',
    'agency_settings',
    'property_viewings',
    'leads',
    'documents',
    'announcements',
    'messages',
    'inspection_items',
    'inspections',
    'maintenance_tickets',
    'contractors',
    'landlord_statements',
    'payments',
    'invoices',
    'leases',
    'applications',
    'compliance_certificates',
    'units',
    'properties',
    'users',
  ];
  for (const table of tables) {
    db.exec(`DROP TABLE IF EXISTS ${table};`);
  }
  db.exec('PRAGMA foreign_keys = ON;');
  createSchema(db);
  seedDatabase(db);
  migrateViewingApplicationLinks(db);
  return db;
}

export function logAgencyActivity(
  agencyId: number,
  actor: { id?: number | null; name: string; role: string },
  category: string,
  title: string,
  detail = ''
): void {
  try {
    const db = getDb();
    db.prepare(`
      INSERT INTO activity_logs (agency_id, actor_user_id, actor_name, actor_role, category, title, detail)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `).run(agencyId || 1, actor.id ?? null, actor.name, actor.role, category, title, detail);
  } catch {
    // Non-fatal audit logging
  }
}
