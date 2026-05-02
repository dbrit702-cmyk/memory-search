import { getDb } from '../database';

export async function createIndexRun(): Promise<number> {
  const db = getDb();
  const result = await db.execute(
    `INSERT INTO index_runs (started_at, status, processed, succeeded, failed)
     VALUES (?, 'running', 0, 0, 0)`,
    [Date.now()]
  );
  return result.insertId ?? 0;
}

export async function updateIndexRun(
  runId: number,
  processed: number,
  succeeded: number,
  failed: number
): Promise<void> {
  const db = getDb();
  await db.execute(
    `UPDATE index_runs SET processed = ?, succeeded = ?, failed = ?
     WHERE id = ?`,
    [processed, succeeded, failed, runId]
  );
}

export async function completeIndexRun(runId: number): Promise<void> {
  const db = getDb();
  await db.execute(
    `UPDATE index_runs SET status = 'completed', finished_at = ?
     WHERE id = ?`,
    [Date.now(), runId]
  );
}

export async function pauseIndexRun(runId: number): Promise<void> {
  const db = getDb();
  await db.execute(
    `UPDATE index_runs SET status = 'paused', finished_at = ?
     WHERE id = ?`,
    [Date.now(), runId]
  );
}

export async function getLatestIndexRun(): Promise<{
  id: number;
  status: string;
  processed: number;
  succeeded: number;
  failed: number;
} | null> {
  const db = getDb();
  const result = await db.execute(
    `SELECT id, status, processed, succeeded, failed
     FROM index_runs ORDER BY started_at DESC LIMIT 1`
  );
  if (result.rows.length === 0) return null;
  const row = result.rows[0];
  return {
    id: row.id as number,
    status: row.status as string,
    processed: row.processed as number,
    succeeded: row.succeeded as number,
    failed: row.failed as number,
  };
}

export async function recoverStaleRun(): Promise<void> {
  const db = getDb();
  // Mark any 'running' run as 'paused' on cold start
  await db.execute(
    `UPDATE index_runs SET status = 'paused' WHERE status = 'running'`
  );
  // Reset any 'running' jobs back to 'pending' so they get retried
  await db.execute(
    `UPDATE index_jobs SET status = 'pending' WHERE status = 'running'`
  );
}

export async function countPendingJobs(): Promise<number> {
  const db = getDb();
  const result = await db.execute(
    `SELECT COUNT(*) as cnt FROM index_jobs WHERE status = 'pending'`
  );
  return (result.rows[0]?.cnt as number) ?? 0;
}