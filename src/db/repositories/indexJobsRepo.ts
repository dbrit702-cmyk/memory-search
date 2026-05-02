import { getDb } from '../database';

export async function enqueueJobs(assetDbIds: number[]): Promise<void> {
  const db = getDb();
  for (const id of assetDbIds) {
    await db.execute(
      `INSERT INTO index_jobs (asset_id, status, attempts, enqueued_at)
       VALUES (?, 'pending', 0, ?)
       ON CONFLICT(asset_id) DO NOTHING`,
      [id, Date.now()]
    );
  }
}

export async function getNextPendingBatch(limit: number): Promise<number[]> {
  const db = getDb();
  const result = await db.execute(
    `SELECT asset_id FROM index_jobs
     WHERE status = 'pending'
     ORDER BY enqueued_at ASC
     LIMIT ?`,
    [limit]
  );
  return result.rows.map((r) => r.asset_id as number);
}

export async function markRunning(assetDbId: number): Promise<void> {
  const db = getDb();
  await db.execute(
    `UPDATE index_jobs SET status = 'running', started_at = ?
     WHERE asset_id = ?`,
    [Date.now(), assetDbId]
  );
}

export async function markDone(assetDbId: number): Promise<void> {
  const db = getDb();
  await db.execute(
    `UPDATE index_jobs SET status = 'done', finished_at = ?
     WHERE asset_id = ?`,
    [Date.now(), assetDbId]
  );
}

export async function markFailed(
  assetDbId: number,
  error: string
): Promise<void> {
  const db = getDb();
  await db.execute(
    `UPDATE index_jobs
     SET status = CASE WHEN attempts >= 2 THEN 'skipped' ELSE 'failed' END,
         attempts = attempts + 1,
         last_error = ?,
         finished_at = ?
     WHERE asset_id = ?`,
    [error, Date.now(), assetDbId]
  );
}

export async function countByStatus(
  status: string
): Promise<number> {
  const db = getDb();
  const result = await db.execute(
    `SELECT COUNT(*) as cnt FROM index_jobs WHERE status = ?`,
    [status]
  );
  return (result.rows[0]?.cnt as number) ?? 0;
}

export async function getPendingAssetIds(limit?: number): Promise<number[]> {
  const db = getDb();
  const query = limit
    ? `SELECT m.id FROM media_assets m
       LEFT JOIN ocr_results o ON o.asset_id = m.id
       WHERE m.is_deleted = 0 AND o.asset_id IS NULL
       ORDER BY m.created_at DESC
       LIMIT ${limit}`
    : `SELECT m.id FROM media_assets m
       LEFT JOIN ocr_results o ON o.asset_id = m.id
       WHERE m.is_deleted = 0 AND o.asset_id IS NULL
       ORDER BY m.created_at DESC`;
  const result = await db.execute(query);
  return result.rows.map((r) => r.id as number);
}

export async function getAssetUriById(
  assetDbId: number
): Promise<{ uri: string; asset_id: string; created_at: number } | null> {
  const db = getDb();
  const result = await db.execute(
    `SELECT uri, asset_id, created_at FROM media_assets WHERE id = ?`,
    [assetDbId]
  );
  if (result.rows.length === 0) return null;
  return {
    uri: result.rows[0].uri as string,
    asset_id: result.rows[0].asset_id as string,
    created_at: result.rows[0].created_at as number,
  };
}