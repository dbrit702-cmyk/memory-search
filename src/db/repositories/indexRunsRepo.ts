import { getDatabase } from '../database';

export type RunStatus = 'running' | 'paused' | 'completed' | 'failed';

export interface IndexRunRow {
  id: number;
  status: RunStatus;
  total: number;
  processed: number;
  succeeded: number;
  failed: number;
  started_at: number;
  completed_at: number | null;
}

export function createRun(total: number): number {
  const db = getDatabase();
  const now = Date.now();
  db.executeSync(
    `INSERT INTO index_runs
      (status, total, processed, succeeded, failed, started_at)
     VALUES ('running', ?, 0, 0, 0, ?)`,
    [total, now]
  );
  const result = db.executeSync(
    'SELECT id FROM index_runs ORDER BY id DESC LIMIT 1'
  );
  return (result.rows?.[0]?.id as number) ?? 0;
}

export function updateRun(
  runId: number,
  processed: number,
  succeeded: number,
  failed: number
): void {
  const db = getDatabase();
  db.executeSync(
    `UPDATE index_runs SET
       processed = ?,
       succeeded = ?,
       failed = ?
     WHERE id = ?`,
    [processed, succeeded, failed, runId]
  );
}

export function completeRun(runId: number): void {
  const db = getDatabase();
  db.executeSync(
    `UPDATE index_runs SET
       status = 'completed',
       completed_at = ?
     WHERE id = ?`,
    [Date.now(), runId]
  );
}

export function pauseRun(runId: number): void {
  const db = getDatabase();
  db.executeSync(
    `UPDATE index_runs SET status = 'paused' WHERE id = ?`,
    [runId]
  );
}

export function failRun(runId: number): void {
  const db = getDatabase();
  db.executeSync(
    `UPDATE index_runs SET status = 'failed', completed_at = ? WHERE id = ?`,
    [Date.now(), runId]
  );
}

export function getLatestRun(): IndexRunRow | null {
  const db = getDatabase();
  const result = db.executeSync(
    'SELECT * FROM index_runs ORDER BY id DESC LIMIT 1'
  );
  return (result.rows?.[0] as unknown as IndexRunRow) ?? null;
}