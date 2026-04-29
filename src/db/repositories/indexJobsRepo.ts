import { getDatabase } from '../database';

export type JobStatus = 'pending' | 'running' | 'done' | 'failed';

export function enqueueJobs(assetDbIds: number[]): void {
  const db = getDatabase();
  const now = Date.now();
  for (const id of assetDbIds) {
    db.executeSync(
      `INSERT OR IGNORE INTO index_jobs
        (asset_id, status, created_at, updated_at)
       VALUES (?, 'pending', ?, ?)`,
      [id, now, now]
    );
  }
}

export function getNextPendingBatch(limit: number): number[] {
  const db = getDatabase();
  const result = db.executeSync(
    `SELECT asset_id FROM index_jobs
     WHERE status = 'pending'
     ORDER BY id ASC
     LIMIT ?`,
    [limit]
  );
  return (result.rows ?? []).map((r: any) => r.asset_id as number);
}

export function markRunning(assetDbId: number): void {
  const db = getDatabase();
  db.executeSync(
    `UPDATE index_jobs SET status = 'running', updated_at = ?
     WHERE asset_id = ?`,
    [Date.now(), assetDbId]
  );
}

export function markDone(assetDbId: number): void {
  const db = getDatabase();
  db.executeSync(
    `UPDATE index_jobs SET status = 'done', updated_at = ?
     WHERE asset_id = ?`,
    [Date.now(), assetDbId]
  );
}

export function markFailed(assetDbId: number, error: string): void {
  const db = getDatabase();
  db.executeSync(
    `UPDATE index_jobs SET status = 'failed', error = ?, updated_at = ?
     WHERE asset_id = ?`,
    [error, Date.now(), assetDbId]
  );
}

export function countPending(): number {
  const db = getDatabase();
  const result = db.executeSync(
    `SELECT COUNT(*) as count FROM index_jobs WHERE status = 'pending'`
  );
  return (result.rows?.[0]?.count as number) ?? 0;
}

export function countByStatus(status: JobStatus): number {
  const db = getDatabase();
  const result = db.executeSync(
    `SELECT COUNT(*) as count FROM index_jobs WHERE status = ?`,
    [status]
  );
  return (result.rows?.[0]?.count as number) ?? 0;
}

export function clearAllJobs(): void {
  const db = getDatabase();
  db.executeSync('DELETE FROM index_jobs');
}