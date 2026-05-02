import { getDb } from '../database';
import { MediaAsset } from '../../media/types';

export interface MediaAssetInput {
  asset_id: string;
  source_type: string;
  uri: string;
  filename: string | null;
  album_name: string | null;
  width: number;
  height: number;
  created_at: number;
  modified_at: number;
}

export async function upsertAsset(input: MediaAssetInput): Promise<void> {
  const db = getDb();
  await db.execute(
    `INSERT INTO media_assets (
      asset_id, source_type, uri, filename, album_name,
      width, height, created_at, modified_at,
      is_deleted, discovered_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?)
    ON CONFLICT(asset_id) DO UPDATE SET
      uri = excluded.uri,
      filename = excluded.filename,
      album_name = excluded.album_name,
      width = excluded.width,
      height = excluded.height,
      modified_at = excluded.modified_at,
      is_deleted = 0`,
    [
      input.asset_id,
      input.source_type,
      input.uri,
      input.filename,
      input.album_name,
      input.width,
      input.height,
      input.created_at,
      input.modified_at,
      Date.now(),
    ]
  );
}

export async function countAll(): Promise<number> {
  const db = getDb();
  const result = await db.execute(
    'SELECT COUNT(*) as cnt FROM media_assets WHERE is_deleted = 0'
  );
  return (result.rows[0]?.cnt as number) ?? 0;
}

export async function countBySourceType(sourceType: string): Promise<number> {
  const db = getDb();
  const result = await db.execute(
    'SELECT COUNT(*) as cnt FROM media_assets WHERE source_type = ? AND is_deleted = 0',
    [sourceType]
  );
  return (result.rows[0]?.cnt as number) ?? 0;
}

export async function markMissingAsDeleted(seenAssetIds: string[]): Promise<number> {
  const db = getDb();
  if (seenAssetIds.length === 0) return 0;
  const placeholders = seenAssetIds.map(() => '?').join(',');
  const result = await db.execute(
    `UPDATE media_assets SET is_deleted = 1
     WHERE asset_id NOT IN (${placeholders}) AND is_deleted = 0`,
    seenAssetIds
  );
  return result.rowsAffected ?? 0;
}
export async function getLatestAsset(): Promise<{
  id: number;
  asset_id: string;
  uri: string;
} | null> {
  const db = getDb();
  const result = await db.execute(
    `SELECT id, asset_id, uri FROM media_assets
     WHERE is_deleted = 0
     ORDER BY created_at DESC
     LIMIT 1`
  );
  if (result.rows.length === 0) return null;
  return {
    id: result.rows[0].id as number,
    asset_id: result.rows[0].asset_id as string,
    uri: result.rows[0].uri as string,
  };
}