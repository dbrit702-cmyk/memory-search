import { getDatabase } from '../database';

export function upsertAssetSearch(
  assetDbId: number,
  ocrText: string,
  labelsText: string,
  dateText: string
): void {
  const db = getDatabase();

  db.executeSync(
    'DELETE FROM asset_search_fts WHERE asset_id = ?',
    [assetDbId]
  );

  db.executeSync(
    `INSERT INTO asset_search_fts (ocr_text, labels_text, date_text, asset_id)
     VALUES (?, ?, ?, ?)`,
    [ocrText, labelsText, dateText, assetDbId]
  );
}

export interface AssetSearchResult {
  id: number;
  asset_id: string;
  uri: string;
  created_at: number;
  album_name: string | null;
  snippet: string;
  rank: number;
}

export function searchAssets(
  rawQuery: string,
  limit: number = 50
): AssetSearchResult[] {
  const db = getDatabase();

  try {
    const result = db.executeSync(
      `SELECT m.id, m.asset_id, m.uri, m.created_at, m.album_name,
              snippet(asset_search_fts, 0, '[', ']', '...', 24) AS snippet,
              bm25(asset_search_fts) AS rank
       FROM asset_search_fts
       JOIN media_assets m ON m.id = asset_search_fts.asset_id
       WHERE asset_search_fts MATCH ?
       AND m.is_deleted = 0
       ORDER BY m.created_at DESC
       LIMIT ?`,
      [rawQuery, limit]
    );
    return (result.rows ?? []) as unknown as AssetSearchResult[];
  } catch (e: any) {
    console.error('[assetSearchRepo] query error:', e.message);
    return [];
  }
}

export function countSearchIndexed(): number {
  const db = getDatabase();
  const result = db.executeSync(
    'SELECT COUNT(*) as count FROM asset_search_fts'
  );
  return (result.rows?.[0]?.count as number) ?? 0;
}