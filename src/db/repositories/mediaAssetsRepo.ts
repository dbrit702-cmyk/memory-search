import { getDatabase } from '../database';
import { MediaAsset } from '../../media/types';

export interface MediaAssetRow {
  id: number;
  asset_id: string;
  uri: string;
  filename: string;
  created_at: number;
  modified_at: number;
  width: number;
  height: number;
  source_type: string;
  album_name: string | null;
  is_deleted: number;
  indexed_at: number | null;
}

export function upsertAsset(asset: MediaAsset): void {
  const db = getDatabase();
  db.executeSync(
    `INSERT INTO media_assets
      (asset_id, uri, filename, created_at, modified_at, width, height, source_type, album_name, is_deleted)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 0)
     ON CONFLICT(asset_id) DO UPDATE SET
       uri = excluded.uri,
       filename = excluded.filename,
       modified_at = excluded.modified_at,
       is_deleted = 0`,
    [
      asset.id,
      asset.uri,
      asset.filename,
      asset.createdAt,
      asset.modifiedAt,
      asset.width,
      asset.height,
      asset.sourceType,
      asset.albumName ?? null,
    ]
  );
}

export function markMissingAsDeleted(seenAssetIds: string[]): void {
  const db = getDatabase();
  if (seenAssetIds.length === 0) {
    db.executeSync(
      "UPDATE media_assets SET is_deleted = 1 WHERE source_type = 'screenshot'"
    );
    return;
  }
  const placeholders = seenAssetIds.map(() => '?').join(', ');
  db.executeSync(
    `UPDATE media_assets SET is_deleted = 1
     WHERE source_type = 'screenshot'
     AND asset_id NOT IN (${placeholders})`,
    seenAssetIds
  );
}

export function countAll(): number {
  const db = getDatabase();
  const result = db.executeSync(
    'SELECT COUNT(*) as count FROM media_assets WHERE is_deleted = 0'
  );
  return (result.rows?.[0]?.count as number) ?? 0;
}

export function countDeleted(): number {
  const db = getDatabase();
  const result = db.executeSync(
    'SELECT COUNT(*) as count FROM media_assets WHERE is_deleted = 1'
  );
  return (result.rows?.[0]?.count as number) ?? 0;
}

export function countBySourceType(sourceType: string): number {
  const db = getDatabase();
  const result = db.executeSync(
    'SELECT COUNT(*) as count FROM media_assets WHERE source_type = ? AND is_deleted = 0',
    [sourceType]
  );
  return (result.rows?.[0]?.count as number) ?? 0;
}

export function findByAssetId(assetId: string): MediaAssetRow | null {
  const db = getDatabase();
  const result = db.executeSync(
    'SELECT * FROM media_assets WHERE asset_id = ?',
    [assetId]
  );
return (result.rows?.[0] as unknown as MediaAssetRow) ?? null;
}