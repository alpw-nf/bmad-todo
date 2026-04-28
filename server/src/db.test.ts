import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import path from 'node:path';
import os from 'node:os';
import fs from 'node:fs';

import { initDb, getAllTodos, getTodoById, createTodo, deleteTodo, getHealth, getDb } from './db.ts';

let tmpDir: string;
let dbPath: string;

beforeEach(() => {
  tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'todos-db-test-'));
  dbPath = path.join(tmpDir, 'test.db');
  initDb(dbPath);
});

afterEach(() => {
  getDb().close();
  fs.rmSync(tmpDir, { recursive: true, force: true });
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

  describe('createTodo', () => {
    it('inserts a row and returns a Todo with completed: false', () => {
      const id = 'test-id-1';
      const createdAt = new Date().toISOString();
      const todo = createTodo(id, 'Buy groceries', createdAt);

      expect(todo).toEqual({
        id,
        description: 'Buy groceries',
        completed: false,
        createdAt,
      });

      const row = getDb().prepare('SELECT * FROM todos WHERE id = ?').get(id);
      expect(row).toMatchObject({
        id,
        description: 'Buy groceries',
        completed: 0,
        created_at: createdAt,
      });
    });
  });

  describe('getTodoById', () => {
    it('returns the created Todo', () => {
      const id = 'test-id-2';
      const createdAt = new Date().toISOString();
      createTodo(id, 'Read book', createdAt);

      const found = getTodoById(id);
      expect(found).toEqual({
        id,
        description: 'Read book',
        completed: false,
        createdAt,
      });
    });

    it('returns undefined for an unknown ID', () => {
      expect(getTodoById('does-not-exist')).toBeUndefined();
    });
  });

  describe('getAllTodos', () => {
    it('returns multiple inserted Todos in created_at DESC order', () => {
      createTodo('id-oldest', 'oldest', '2026-01-01T00:00:00.000Z');
      createTodo('id-middle', 'middle', '2026-02-01T00:00:00.000Z');
      createTodo('id-newest', 'newest', '2026-03-01T00:00:00.000Z');

      const todos = getAllTodos();
      expect(todos.map((t) => t.id)).toEqual(['id-newest', 'id-middle', 'id-oldest']);
      expect(todos.every((t) => t.completed === false)).toBe(true);
    });
  });

  describe('deleteTodo', () => {
    it('returns true and removes the row when the id exists', () => {
      const id = 'delete-me';
      const createdAt = new Date().toISOString();
      createTodo(id, 'temp', createdAt);

      expect(deleteTodo(id)).toBe(true);
      expect(getTodoById(id)).toBeUndefined();
    });

    it('returns false when the id does not exist (no row to remove)', () => {
      expect(deleteTodo('does-not-exist')).toBe(false);
    });
  });

  describe('toTodo boolean transformation', () => {
    it('returns completed: false for integer 0 and true for integer 1', () => {
      const createdAt = new Date().toISOString();
      createTodo('toggle-id', 'toggle me', createdAt);

      const beforeToggle = getTodoById('toggle-id');
      expect(beforeToggle?.completed).toBe(false);

      getDb().prepare('UPDATE todos SET completed = 1 WHERE id = ?').run('toggle-id');

      const afterToggle = getTodoById('toggle-id');
      expect(afterToggle?.completed).toBe(true);
    });
  });

  describe('getHealth', () => {
    it('returns true when the database is initialized and reachable', () => {
      expect(getHealth()).toBe(true);
    });

    it('throws when the connection has been closed', () => {
      getDb().close();
      expect(() => getHealth()).toThrow();
    });
  });
});
