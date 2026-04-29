import Database from 'better-sqlite3';
import fs from 'node:fs';
import path from 'node:path';

import type { Todo } from './schema.js';

let db: Database.Database | undefined;

function getDbOrThrow(): Database.Database {
  if (!db) throw new Error('Database not initialized — call initDb() first');
  return db;
}

interface TodoRow {
  id: string;
  description: string;
  completed: number;
  created_at: string;
}

function toTodo(row: TodoRow): Todo {
  return {
    id: row.id,
    description: row.description,
    completed: row.completed === 1,
    createdAt: row.created_at,
  };
}

export function initDb(dbPath: string): void {
  const dir = path.dirname(dbPath);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  db = new Database(dbPath);
  db.pragma('journal_mode = WAL');
  db.exec(`
    CREATE TABLE IF NOT EXISTS todos (
      id TEXT PRIMARY KEY,
      description TEXT NOT NULL,
      completed INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    )
  `);
}

export function getAllTodos(): Todo[] {
  const rows = getDbOrThrow()
    .prepare('SELECT * FROM todos ORDER BY created_at DESC')
    .all() as TodoRow[];
  return rows.map(toTodo);
}

export function getTodoById(id: string): Todo | undefined {
  const row = getDbOrThrow().prepare('SELECT * FROM todos WHERE id = ?').get(id) as
    | TodoRow
    | undefined;
  return row ? toTodo(row) : undefined;
}

export function createTodo(id: string, description: string, createdAt: string): Todo {
  getDbOrThrow()
    .prepare('INSERT INTO todos (id, description, completed, created_at) VALUES (?, ?, 0, ?)')
    .run(id, description, createdAt);
  return { id, description, completed: false, createdAt };
}

export function updateTodoCompleted(id: string, completed: boolean): Todo | undefined {
  const result = getDbOrThrow()
    .prepare('UPDATE todos SET completed = ? WHERE id = ?')
    .run(completed ? 1 : 0, id);
  if (result.changes === 0) return undefined;
  return getTodoById(id);
}

export function deleteTodo(id: string): boolean {
  const result = getDbOrThrow().prepare('DELETE FROM todos WHERE id = ?').run(id);
  return result.changes > 0;
}

export function getHealth(): true {
  const result = getDbOrThrow().prepare('SELECT 1').get();
  if (result === undefined) {
    throw new Error('Database liveness probe returned no row');
  }
  return true;
}

export function getDb(): Database.Database {
  return getDbOrThrow();
}
