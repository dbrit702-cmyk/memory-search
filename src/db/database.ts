import { open } from '@op-engineering/op-sqlite';

let _db: ReturnType<typeof open> | null = null;

export function getDb() {
  if (!_db) {
    _db = open({ name: 'memory_search.db' });
    _db.execute('PRAGMA journal_mode = WAL');
    _db.execute('PRAGMA synchronous = NORMAL');
    _db.execute('PRAGMA foreign_keys = ON');
  }
  return _db;
}