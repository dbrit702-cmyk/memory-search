import { getDb } from '../database';
import { ImageLabel } from '../../vision/imageLabelingService';

export async function upsertImageLabels(
  assetDbId: number,
  labels: ImageLabel[]
): Promise<void> {
  const db = getDb();

  // Delete existing labels for this asset then reinsert
  await db.execute('DELETE FROM image_labels WHERE asset_id = ?', [assetDbId]);

  for (const label of labels) {
    await db.execute(
      `INSERT INTO image_labels (asset_id, label, confidence, labeled_at)
       VALUES (?, ?, ?, ?)`,
      [assetDbId, label.text, label.confidence, Date.now()]
    );
  }
}

export async function getLabelsForAsset(
  assetDbId: number
): Promise<ImageLabel[]> {
  const db = getDb();
  const result = await db.execute(
    'SELECT label, confidence FROM image_labels WHERE asset_id = ? ORDER BY confidence DESC',
    [assetDbId]
  );
  return result.rows.map((r) => ({
    text: r.label as string,
    confidence: r.confidence as number,
  }));
}