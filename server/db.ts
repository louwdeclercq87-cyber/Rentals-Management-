import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { createSchema } from './schema.ts';
import { seedDatabase } from './seed.ts';

const DATA_DIR = path.resolve(process.cwd(), 'data');
const DB_PATH = process.env.RENTALS_DB_PATH
  ? path.resolve(process.env.RENTALS_DB_PATH)
  : path.join(DATA_DIR, 'rentals.db');

let dbInstance: DatabaseSync | null = null;

export function getDb(): DatabaseSync {
  if (!dbInstance) {
    fs.mkdirSync(path.dirname(DB_PATH), { recursive: true });
    dbInstance = new DatabaseSync(DB_PATH);
    dbInstance.exec('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;');
  }
  return dbInstance;
}

export function initDb(): DatabaseSync {
  const db = getDb();
  createSchema(db);
  const countRow = db.prepare('SELECT COUNT(*) AS count FROM users').get() as { count: number };
  if (countRow.count === 0) {
    seedDatabase(db);
  }
  return db;
}

export function resetDemoDb(): DatabaseSync {
  const db = getDb();
  db.exec('PRAGMA foreign_keys = OFF;');
  const tables = [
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
  return db;
}
