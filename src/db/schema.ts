export const SCHEMA_VERSION = 1;

export const CREATE_TABLES = `
CREATE TABLE IF NOT EXISTS media_assets (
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
);

CREATE TABLE IF NOT EXISTS ocr_results (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  asset_id INTEGER NOT NULL UNIQUE REFERENCES media_assets(id) ON DELETE CASCADE,
  text TEXT NOT NULL,
  has_text INTEGER NOT NULL DEFAULT 0,
  word_count INTEGER NOT NULL DEFAULT 0,
  ocr_duration_ms INTEGER,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

CREATE VIRTUAL TABLE IF NOT EXISTS ocr_text_fts USING fts5(
  text,
  asset_id UNINDEXED,
  tokenize = 'unicode61 remove_diacritics 2'
);

CREATE TABLE IF NOT EXISTS index_jobs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  asset_id INTEGER NOT NULL REFERENCES media_assets(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'pending',
  error TEXT,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS index_runs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  status TEXT NOT NULL DEFAULT 'running',
  total INTEGER NOT NULL DEFAULT 0,
  processed INTEGER NOT NULL DEFAULT 0,
  succeeded INTEGER NOT NULL DEFAULT 0,
  failed INTEGER NOT NULL DEFAULT 0,
  cursor TEXT,
  started_at INTEGER NOT NULL,
  completed_at INTEGER
);

CREATE TABLE IF NOT EXISTS app_state (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);
`;

export const CREATE_INDEXES = `
CREATE INDEX IF NOT EXISTS idx_media_source_type ON media_assets(source_type);
CREATE INDEX IF NOT EXISTS idx_media_created_at ON media_assets(created_at);
CREATE INDEX IF NOT EXISTS idx_media_is_deleted ON media_assets(is_deleted);
CREATE INDEX IF NOT EXISTS idx_ocr_has_text ON ocr_results(has_text);
CREATE INDEX IF NOT EXISTS idx_jobs_status ON index_jobs(status);
`;

export const CREATE_TRIGGERS = `
CREATE TRIGGER IF NOT EXISTS ocr_results_ai
AFTER INSERT ON ocr_results BEGIN
  INSERT INTO ocr_text_fts(rowid, text, asset_id)
  VALUES(new.asset_id, new.text, new.asset_id);
END;

CREATE TRIGGER IF NOT EXISTS ocr_results_ad
AFTER DELETE ON ocr_results BEGIN
  DELETE FROM ocr_text_fts WHERE rowid = old.asset_id;
END;

CREATE TRIGGER IF NOT EXISTS ocr_results_au
AFTER UPDATE ON ocr_results BEGIN
  DELETE FROM ocr_text_fts WHERE rowid = old.asset_id;
  INSERT INTO ocr_text_fts(rowid, text, asset_id)
  VALUES(new.asset_id, new.text, new.asset_id);
END;
`;