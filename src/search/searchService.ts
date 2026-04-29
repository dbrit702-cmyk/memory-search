import { getDatabase } from '../db/database';
import { parseQuery } from './queryParser';

export interface SearchResult {
  id: number;
  asset_id: string;
  uri: string;
  created_at: number;
  album_name: string | null;
  snippet: string;
  rank: number;
}

export function search(rawQuery: string, limit: number = 50): SearchResult[] {
  const query = parseQuery(rawQuery);
  if (!query) return [];

  const db = getDatabase();

  try {
    const result = db.executeSync(
      `SELECT m.id, m.asset_id, m.uri, m.created_at, m.album_name,
              snippet(ocr_text_fts, 0, '[', ']', '...', 24) AS snippet,
              bm25(ocr_text_fts) AS rank
       FROM ocr_text_fts
       JOIN media_assets m ON m.id = ocr_text_fts.asset_id
       WHERE ocr_text_fts MATCH ?
       AND m.is_deleted = 0
       ORDER BY m.created_at DESC
       LIMIT ?`,
      [query, limit]
    );

    return (result.rows ?? []) as unknown as SearchResult[];
  } catch (e: any) {
    console.error('[searchService] query error:', e.message);
    return [];
  }
}