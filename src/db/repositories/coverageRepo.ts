import { getDb } from '../database';

export interface CoverageStats {
  totalIndexed: number;
  searchableByText: number;
  searchableByLabels: number;
  withBarcodes: number;
  visualOnly: number;
  failedOrSkipped: number;
}

export async function getCoverageStats(): Promise<CoverageStats> {
  const db = getDb();

  const totalResult = await db.execute(
    `SELECT COUNT(*) as cnt FROM ocr_results`
  );
  const totalIndexed = (totalResult.rows[0]?.cnt as number) ?? 0;

  const textResult = await db.execute(
    `SELECT COUNT(*) as cnt FROM ocr_results WHERE has_text = 1`
  );
  const searchableByText = (textResult.rows[0]?.cnt as number) ?? 0;

  const labelsResult = await db.execute(
    `SELECT COUNT(DISTINCT asset_id) as cnt FROM image_labels
     WHERE confidence >= 0.70`
  );
  const searchableByLabels = (labelsResult.rows[0]?.cnt as number) ?? 0;

  const barcodesResult = await db.execute(
    `SELECT COUNT(DISTINCT asset_id) as cnt FROM barcode_results`
  );
  const withBarcodes = (barcodesResult.rows[0]?.cnt as number) ?? 0;

  const visualOnlyResult = await db.execute(
    `SELECT COUNT(*) as cnt FROM ocr_results WHERE has_text = 0`
  );
  const visualOnly = (visualOnlyResult.rows[0]?.cnt as number) ?? 0;

  const failedResult = await db.execute(
    `SELECT COUNT(*) as cnt FROM index_jobs
     WHERE status IN ('failed', 'skipped')`
  );
  const failedOrSkipped = (failedResult.rows[0]?.cnt as number) ?? 0;

  return {
    totalIndexed,
    searchableByText,
    searchableByLabels,
    withBarcodes,
    visualOnly,
    failedOrSkipped,
  };
}