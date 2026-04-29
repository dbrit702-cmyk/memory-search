import { open } from '@op-engineering/op-sqlite';

let db: ReturnType<typeof open> | null = null;

export function getDatabase(): ReturnType<typeof open> {
  if (!db) {
    db = open({ name: 'memory_search.db' });
    db.executeSync('PRAGMA journal_mode = WAL');
    db.executeSync('PRAGMA synchronous = NORMAL');
    db.executeSync('PRAGMA foreign_keys = ON');
  }
  return db;
}

export function closeDatabase(): void {
  if (db) {
    db.close();
    db = null;
  }
}