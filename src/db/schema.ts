export const CREATE_TABLES = `
CREATE TABLE IF NOT EXISTS media_assets (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  asset_id TEXT NOT NULL UNIQUE,
  source_type TEXT NOT NULL,
  uri TEXT NOT NULL,
  filename TEXT,
  album_name TEXT,
  source_folder TEXT,
  width INTEGER,
  height INTEGER,
  file_size INTEGER,
  created_at INTEGER NOT NULL,
  modified_at INTEGER NOT NULL,
  hash TEXT,
  is_deleted INTEGER NOT NULL DEFAULT 0,
  discovered_at INTEGER NOT NULL,
  CHECK (source_type IN ('screenshot','camera','download','whatsapp','other'))
);

CREATE TABLE IF NOT EXISTS ocr_results (
  asset_id INTEGER PRIMARY KEY,
  text TEXT NOT NULL,
  block_count INTEGER NOT NULL DEFAULT 0,
  has_text INTEGER NOT NULL DEFAULT 0,
  ocr_engine TEXT NOT NULL DEFAULT 'mlkit-v2',
  ocr_duration_ms INTEGER,
  ocred_at INTEGER NOT NULL,
  FOREIGN KEY (asset_id) REFERENCES media_assets(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS image_labels (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  asset_id INTEGER NOT NULL,
  label TEXT NOT NULL,
  confidence REAL NOT NULL,
  source TEXT NOT NULL DEFAULT 'mlkit-image-labeling',
  labeled_at INTEGER NOT NULL,
  FOREIGN KEY (asset_id) REFERENCES media_assets(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS barcode_results (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  asset_id INTEGER NOT NULL,
  format TEXT,
  raw_value TEXT NOT NULL,
  display_value TEXT,
  detected_at INTEGER NOT NULL,
  FOREIGN KEY (asset_id) REFERENCES media_assets(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS index_jobs (
  asset_id INTEGER PRIMARY KEY,
  status TEXT NOT NULL CHECK (status IN ('pending','running','done','failed','skipped')),
  attempts INTEGER NOT NULL DEFAULT 0,
  last_error TEXT,
  enqueued_at INTEGER NOT NULL,
  started_at INTEGER,
  finished_at INTEGER,
  FOREIGN KEY (asset_id) REFERENCES media_assets(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS index_runs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  started_at INTEGER NOT NULL,
  finished_at INTEGER,
  total_assets INTEGER,
  processed INTEGER NOT NULL DEFAULT 0,
  succeeded INTEGER NOT NULL DEFAULT 0,
  failed INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL,
  source_types TEXT,
  cursor TEXT
);

CREATE TABLE IF NOT EXISTS app_state (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);

CREATE VIRTUAL TABLE IF NOT EXISTS asset_search_fts USING fts5(
  ocr_text,
  labels_text,
  date_text,
  barcode_text,
  asset_id UNINDEXED,
  tokenize = 'unicode61 remove_diacritics 2'
);
`;

export const CREATE_INDEXES = `
CREATE INDEX IF NOT EXISTS idx_media_source_type ON media_assets(source_type);
CREATE INDEX IF NOT EXISTS idx_media_created_at ON media_assets(created_at);
CREATE INDEX IF NOT EXISTS idx_media_is_deleted ON media_assets(is_deleted);
CREATE INDEX IF NOT EXISTS idx_ocr_has_text ON ocr_results(has_text);
CREATE INDEX IF NOT EXISTS idx_jobs_status ON index_jobs(status);
CREATE INDEX IF NOT EXISTS idx_labels_asset ON image_labels(asset_id);
CREATE INDEX IF NOT EXISTS idx_labels_confidence ON image_labels(confidence);
CREATE INDEX IF NOT EXISTS idx_barcodes_asset ON barcode_results(asset_id);
`;