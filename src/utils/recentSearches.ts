import { getDatabase } from '../db/database';

const MAX_RECENT = 5;

export function saveRecentSearch(query: string): void {
  if (!query.trim()) return;
  const db = getDatabase();
  const now = Date.now();

  db.executeSync(
    `INSERT OR REPLACE INTO app_state (key, value)
     VALUES (?, ?)`,
    ['recent_search_' + query.trim().toLowerCase(), JSON.stringify({ query: query.trim(), ts: now })]
  );

  pruneRecentSearches();
}

export function getRecentSearches(): string[] {
  const db = getDatabase();
  const result = db.executeSync(
    `SELECT key, value FROM app_state
     WHERE key LIKE 'recent_search_%'
     ORDER BY value DESC
     LIMIT ?`,
    [MAX_RECENT]
  );

  return (result.rows ?? [])
    .map((r: any) => {
      try {
        return JSON.parse(r.value as string).query as string;
      } catch {
        return null;
      }
    })
    .filter((q): q is string => q !== null);
}

export function clearRecentSearches(): void {
  const db = getDatabase();
  db.executeSync(
    `DELETE FROM app_state WHERE key LIKE 'recent_search_%'`
  );
}

function pruneRecentSearches(): void {
  const db = getDatabase();
  const result = db.executeSync(
    `SELECT key FROM app_state
     WHERE key LIKE 'recent_search_%'
     ORDER BY value DESC`
  );

  const rows = (result.rows ?? []) as any[];
  if (rows.length > MAX_RECENT) {
    const toDelete = rows.slice(MAX_RECENT);
    for (const row of toDelete) {
      db.executeSync(
        `DELETE FROM app_state WHERE key = ?`,
        [row.key]
      );
    }
  }
}