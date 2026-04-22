import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import path from 'node:path';
import os from 'node:os';
import fs from 'node:fs';

import { initDb, getAllTodos, getDb } from './db.ts';

let dbPath: string;

beforeEach(() => {
  dbPath = path.join(os.tmpdir(), `test-${Date.now()}.db`);
  initDb(dbPath);
});

afterEach(() => {
  getDb().close();
  fs.rmSync(dbPath, { force: true });
  fs.rmSync(dbPath + '-wal', { force: true });
  fs.rmSync(dbPath + '-shm', { force: true });
});

describe('db', () => {
  it('initializes the database and creates the todos table', () => {
    const db = getDb();
    const tables = db
      .prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='todos'")
      .all();
    expect(tables).toHaveLength(1);
  });

  it('returns an empty array when no todos exist', () => {
    const todos = getAllTodos();
    expect(todos).toEqual([]);
  });

  it('creates todos table with correct columns', () => {
    const db = getDb();
    const columns = db.prepare('PRAGMA table_info(todos)').all() as { name: string }[];
    const columnNames = columns.map((c) => c.name);
    expect(columnNames).toContain('id');
    expect(columnNames).toContain('description');
    expect(columnNames).toContain('completed');
    expect(columnNames).toContain('created_at');
  });
});
