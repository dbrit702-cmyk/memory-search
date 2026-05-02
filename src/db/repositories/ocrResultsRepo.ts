import { getDb } from '../database';
import { OcrResult } from '../../ocr/ocrService';

export interface OcrResultInput {
  assetDbId: number;
  result: OcrResult;
}

export async function upsertOcrResult(input: OcrResultInput): Promise<void> {
  const db = getDb();
  await db.execute(
    `INSERT INTO ocr_results (
      asset_id, text, block_count, has_text,
      ocr_engine, ocr_duration_ms, ocred_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(asset_id) DO UPDATE SET
      text = excluded.text,
      block_count = excluded.block_count,
      has_text = excluded.has_text,
      ocr_engine = excluded.ocr_engine,
      ocr_duration_ms = excluded.ocr_duration_ms,
      ocred_at = excluded.ocred_at`,
    [
      input.assetDbId,
      input.result.text,
      input.result.blockCount,
      input.result.hasText ? 1 : 0,
      input.result.engine,
      input.result.durationMs,
      Date.now(),
    ]
  );
}

export async function findOcrByAssetDbId(
  assetDbId: number
): Promise<{ text: string } | null> {
  const db = getDb();
  const result = await db.execute(
    'SELECT text FROM ocr_results WHERE asset_id = ?',
    [assetDbId]
  );
  if (result.rows.length === 0) return null;
  return { text: result.rows[0].text as string };
}

export async function countOcrResults(): Promise<number> {
  const db = getDb();
  const result = await db.execute('SELECT COUNT(*) as cnt FROM ocr_results');
  return (result.rows[0]?.cnt as number) ?? 0;
}