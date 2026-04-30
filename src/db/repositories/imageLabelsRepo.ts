import { getDatabase } from '../database';

export interface ImageLabelRow {
  id: number;
  asset_id: number;
  label: string;
  confidence: number;
  source: string;
  labeled_at: number;
}

export function upsertLabels(
  assetDbId: number,
  labels: { label: string; confidence: number }[]
): void {
  const db = getDatabase();
  const now = Date.now();

  db.executeSync(
    'DELETE FROM image_labels WHERE asset_id = ?',
    [assetDbId]
  );

  for (const { label, confidence } of labels) {
    db.executeSync(
      `INSERT INTO image_labels (asset_id, label, confidence, labeled_at)
       VALUES (?, ?, ?, ?)`,
      [assetDbId, label.toLowerCase(), confidence, now]
    );
  }
}

export function getLabelsForAsset(assetDbId: number): ImageLabelRow[] {
  const db = getDatabase();
  const result = db.executeSync(
    'SELECT * FROM image_labels WHERE asset_id = ? ORDER BY confidence DESC',
    [assetDbId]
  );
  return (result.rows ?? []) as unknown as ImageLabelRow[];
}

export function getIndexableLabels(
  assetDbId: number,
  minConfidence: number = 0.70
): string[] {
  const db = getDatabase();
  const result = db.executeSync(
    `SELECT label FROM image_labels
     WHERE asset_id = ? AND confidence >= ?
     ORDER BY confidence DESC`,
    [assetDbId, minConfidence]
  );
  return (result.rows ?? []).map((r: any) => r.label as string);
}

export function countLabeled(): number {
  const db = getDatabase();
  const result = db.executeSync(
    'SELECT COUNT(DISTINCT asset_id) as count FROM image_labels'
  );
  return (result.rows?.[0]?.count as number) ?? 0;
}