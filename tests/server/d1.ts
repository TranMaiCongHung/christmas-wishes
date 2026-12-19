import { readdirSync, readFileSync } from 'node:fs';
import { DatabaseSync, type SQLInputValue } from 'node:sqlite';
import type { Database, Statement } from '../../server/types';

const MIGRATIONS = new URL('../../migrations/', import.meta.url);

/** Áp toàn bộ migration (kể cả dữ liệu mẫu) lên SQLite trong bộ nhớ. */
export function createDatabase(): DatabaseSync {
  const sqlite = new DatabaseSync(':memory:');
  for (const file of readdirSync(MIGRATIONS).sort()) {
    sqlite.exec(readFileSync(new URL(file, MIGRATIONS), 'utf8'));
  }
  return sqlite;
}

/** Adapter theo hình dạng D1 để handler chạy trên SQL thật. */
export function toD1(sqlite: DatabaseSync): Database {
  const statement = (query: string, values: SQLInputValue[]): Statement => ({
    bind: (...next) => statement(query, next as SQLInputValue[]),
    first: async <T>() => (sqlite.prepare(query).get(...values) as T | undefined) ?? null,
    all: async <T>() => ({ results: sqlite.prepare(query).all(...values) as T[] }),
    run: async () => ({ meta: { changes: Number(sqlite.prepare(query).run(...values).changes) } }),
  });
  return { prepare: (query) => statement(query, []) };
}
