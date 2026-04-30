import { open } from '@op-engineering/op-sqlite';
import { SCHEMA_VERSION } from '../schema';

type DB = ReturnType<typeof open>;

export function runMigration001(db: DB): void {

  // Tables
  db.executeSync(`CREATE TABLE IF NOT EXISTS media_assets (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    asset_id TEXT NOT NULL UNIQUE,
    uri TEXT NOT NULL,
    filename TEXT NOT NULL,
    created_at INTEGER NOT NULL,
    modified_at INTEGER NOT NULL,
    width INTEGER NOT NULL,
    height INTEGER NOT NULL,
    source_type TEXT NOT NULL DEFAULT 'screenshot',
    album_name TEXT,
    is_deleted INTEGER NOT NULL DEFAULT 0,
    indexed_at INTEGER
  )`);

  db.executeSync(`CREATE TABLE IF NOT EXISTS ocr_results (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    asset_id INTEGER NOT NULL UNIQUE REFERENCES media_assets(id) ON DELETE CASCADE,
    text TEXT NOT NULL,
    has_text INTEGER NOT NULL DEFAULT 0,
    word_count INTEGER NOT NULL DEFAULT 0,
    ocr_duration_ms INTEGER,
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL
  )`);

  db.executeSync(`CREATE TABLE IF NOT EXISTS image_labels (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    asset_id INTEGER NOT NULL REFERENCES media_assets(id) ON DELETE CASCADE,
    label TEXT NOT NULL,
    confidence REAL NOT NULL,
    source TEXT NOT NULL DEFAULT 'mlkit-image-labeling',
    labeled_at INTEGER NOT NULL
  )`);

  db.executeSync(`CREATE VIRTUAL TABLE IF NOT EXISTS ocr_text_fts USING fts5(
    text,
    asset_id UNINDEXED,
    tokenize = 'unicode61 remove_diacritics 2'
  )`);

  db.executeSync(`CREATE VIRTUAL TABLE IF NOT EXISTS asset_search_fts USING fts5(
    ocr_text,
    labels_text,
    date_text,
    asset_id UNINDEXED,
    tokenize = 'unicode61 remove_diacritics 2'
  )`);

  db.executeSync(`CREATE TABLE IF NOT EXISTS index_jobs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    asset_id INTEGER NOT NULL REFERENCES media_assets(id) ON DELETE CASCADE,
    status TEXT NOT NULL DEFAULT 'pending',
    error TEXT,
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL
  )`);

  db.executeSync(`CREATE TABLE IF NOT EXISTS index_runs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    status TEXT NOT NULL DEFAULT 'running',
    total INTEGER NOT NULL DEFAULT 0,
    processed INTEGER NOT NULL DEFAULT 0,
    succeeded INTEGER NOT NULL DEFAULT 0,
    failed INTEGER NOT NULL DEFAULT 0,
    cursor TEXT,
    started_at INTEGER NOT NULL,
    completed_at INTEGER
  )`);

  db.executeSync(`CREATE TABLE IF NOT EXISTS app_state (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL
  )`);

  // Indexes
  db.executeSync(`CREATE INDEX IF NOT EXISTS idx_media_source_type ON media_assets(source_type)`);
  db.executeSync(`CREATE INDEX IF NOT EXISTS idx_media_created_at ON media_assets(created_at)`);
  db.executeSync(`CREATE INDEX IF NOT EXISTS idx_media_is_deleted ON media_assets(is_deleted)`);
  db.executeSync(`CREATE INDEX IF NOT EXISTS idx_ocr_has_text ON ocr_results(has_text)`);
  db.executeSync(`CREATE INDEX IF NOT EXISTS idx_jobs_status ON index_jobs(status)`);
  db.executeSync(`CREATE INDEX IF NOT EXISTS idx_labels_asset_id ON image_labels(asset_id)`);
  db.executeSync(`CREATE INDEX IF NOT EXISTS idx_labels_confidence ON image_labels(confidence)`);

  // Triggers for ocr_text_fts
  db.executeSync(`CREATE TRIGGER IF NOT EXISTS ocr_results_ai
    AFTER INSERT ON ocr_results BEGIN
      INSERT INTO ocr_text_fts(rowid, text, asset_id)
      VALUES(new.asset_id, new.text, new.asset_id);
    END`);

  db.executeSync(`CREATE TRIGGER IF NOT EXISTS ocr_results_ad
    AFTER DELETE ON ocr_results BEGIN
      DELETE FROM ocr_text_fts WHERE rowid = old.asset_id;
    END`);

  db.executeSync(`CREATE TRIGGER IF NOT EXISTS ocr_results_au
    AFTER UPDATE ON ocr_results BEGIN
      DELETE FROM ocr_text_fts WHERE rowid = old.asset_id;
      INSERT INTO ocr_text_fts(rowid, text, asset_id)
      VALUES(new.asset_id, new.text, new.asset_id);
    END`);

  // Schema version
  db.executeSync(
    "INSERT OR REPLACE INTO app_state (key, value) VALUES ('schema_version', ?)",
    [String(SCHEMA_VERSION)]
  );
}

export function initializeDatabase(db: DB): void {
  try {
    const result = db.executeSync(
      "SELECT value FROM app_state WHERE key = 'schema_version'"
    );
    const currentVersion = result.rows?.[0]?.value ?? null;
    if (!currentVersion) {
      runMigration001(db);
    } else {
      runMigration002(db);
    }
  } catch (e) {
    runMigration001(db);
  }
}

export function runMigration002(db: DB): void {
  try {
    db.executeSync(`CREATE TABLE IF NOT EXISTS image_labels (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      asset_id INTEGER NOT NULL REFERENCES media_assets(id) ON DELETE CASCADE,
      label TEXT NOT NULL,
      confidence REAL NOT NULL,
      source TEXT NOT NULL DEFAULT 'mlkit-image-labeling',
      labeled_at INTEGER NOT NULL
    )`);

    db.executeSync(`CREATE VIRTUAL TABLE IF NOT EXISTS asset_search_fts USING fts5(
      ocr_text,
      labels_text,
      date_text,
      asset_id UNINDEXED,
      tokenize = 'unicode61 remove_diacritics 2'
    )`);

    db.executeSync(`CREATE INDEX IF NOT EXISTS idx_labels_asset_id ON image_labels(asset_id)`);
    db.executeSync(`CREATE INDEX IF NOT EXISTS idx_labels_confidence ON image_labels(confidence)`);

    db.executeSync(
      "INSERT OR REPLACE INTO app_state (key, value) VALUES ('schema_version', '2')"
    );
  } catch (e) {
    // Tables may already exist
  }
}