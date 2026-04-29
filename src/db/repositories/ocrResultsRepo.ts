import { getDatabase } from '../database';

export interface OCRResultRow {
  id: number;
  asset_id: number;
  text: string;
  has_text: number;
  word_count: number;
  ocr_duration_ms: number | null;
  created_at: number;
  updated_at: number;
}

export function upsertOcrResult(
  assetDbId: number,
  text: string,
  hasText: boolean,
  wordCount: number,
  durationMs: number
): void {
  const db = getDatabase();
  const now = Date.now();
  db.executeSync(
    `INSERT INTO ocr_results
      (asset_id, text, has_text, word_count, ocr_duration_ms, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(asset_id) DO UPDATE SET
       text = excluded.text,
       has_text = excluded.has_text,
       word_count = excluded.word_count,
       ocr_duration_ms = excluded.ocr_duration_ms,
       updated_at = excluded.updated_at`,
    [assetDbId, text, hasText ? 1 : 0, wordCount, durationMs, now, now]
  );
}

export function findByAssetDbId(assetDbId: number): OCRResultRow | null {
  const db = getDatabase();
  const result = db.executeSync(
    'SELECT * FROM ocr_results WHERE asset_id = ?',
    [assetDbId]
  );
  return (result.rows?.[0] as unknown as OCRResultRow) ?? null;
}

export function countIndexed(): number {
  const db = getDatabase();
  const result = db.executeSync(
    'SELECT COUNT(*) as count FROM ocr_results'
  );
  return (result.rows?.[0]?.count as number) ?? 0;
}