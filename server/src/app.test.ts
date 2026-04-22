import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import path from 'node:path';
import os from 'node:os';
import fs from 'node:fs';

import app from './app.ts';
import { initDb, getDb } from './db.ts';

let dbPath: string;

beforeAll(() => {
  dbPath = path.join(os.tmpdir(), `test-app-${Date.now()}.db`);
  initDb(dbPath);
});

afterAll(() => {
  getDb().close();
  fs.rmSync(dbPath, { force: true });
  fs.rmSync(dbPath + '-wal', { force: true });
  fs.rmSync(dbPath + '-shm', { force: true });
});

describe('GET /api/todos', () => {
  it('returns 200 with an empty array when no todos exist', async () => {
    const response = await request(app).get('/api/todos');
    expect(response.status).toBe(200);
    expect(response.body).toEqual([]);
  });
});
