import { getDb } from '../db/database';
import { parseQuery } from './queryParser';
import { resolveMatchReason, MatchReason } from './matchReason';

export interface SearchResult {
  assetDbId: number;
  assetId: string;
  uri: string;
  createdAt: number;
  albumName: string | null;
  matchReason: MatchReason;
}

export async function search(
  rawQuery: string,
  limit: number = 50
): Promise<SearchResult[]> {
  const query = parseQuery(rawQuery);
  if (!query) return [];

  const db = getDb();

  try {
    const result = await db.execute(
      `SELECT
         m.id as asset_db_id,
         m.asset_id,
         m.uri,
         m.created_at,
         m.album_name,
         snippet(asset_search_fts, 0, '<mark>', '</mark>', '...', 24) AS ocr_snippet,
         snippet(asset_search_fts, 1, '<mark>', '</mark>', '...', 24) AS labels_snippet,
         snippet(asset_search_fts, 3, '<mark>', '</mark>', '...', 24) AS barcode_snippet,
         snippet(asset_search_fts, 2, '<mark>', '</mark>', '...', 24) AS date_snippet,
         rank
       FROM asset_search_fts
       JOIN media_assets m ON m.id = CAST(asset_search_fts.asset_id AS INTEGER)
       WHERE asset_search_fts MATCH ? AND m.is_deleted = 0
       ORDER BY rank
       LIMIT ?`,
      [query, limit]
    );

    return result.rows.map((row) => {
      const matchReason = resolveMatchReason(
        row.ocr_snippet as string | null,
        row.labels_snippet as string | null,
        row.barcode_snippet as string | null,
        row.date_snippet as string | null,
      );

      return {
        assetDbId: row.asset_db_id as number,
        assetId: row.asset_id as string,
        uri: row.uri as string,
        createdAt: row.created_at as number,
        albumName: row.album_name as string | null,
        matchReason,
      };
    });
  } catch (e: any) {
    console.error('[searchService] Search failed:', e?.message ?? e);
    return [];
  }
}