import { getDb } from '../database';
import { CREATE_TABLES, CREATE_INDEXES } from '../schema';

const SCHEMA_VERSION = 1;

export async function runMigrations(): Promise<void> {
  const db = getDb();

  // Create app_state first so we can track schema version
  await db.execute(`
    CREATE TABLE IF NOT EXISTS app_state (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    )
  `);

  const result = await db.execute(
    "SELECT value FROM app_state WHERE key = 'schema_version'"
  );

  const currentVersion = result.rows.length > 0
    ? parseInt(result.rows[0].value as string, 10)
    : 0;

  if (currentVersion >= SCHEMA_VERSION) return;

  // Run all CREATE TABLE statements
  const statements = CREATE_TABLES.split(';').map(s => s.trim()).filter(Boolean);
  for (const statement of statements) {
    await db.execute(statement);
  }

  // Run all CREATE INDEX statements
  const indexes = CREATE_INDEXES.split(';').map(s => s.trim()).filter(Boolean);
  for (const index of indexes) {
    await db.execute(index);
  }

  // Save schema version
  await db.execute(
    "INSERT OR REPLACE INTO app_state(key, value) VALUES('schema_version', ?)",
    [String(SCHEMA_VERSION)]
  );
}