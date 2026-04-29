import { describe, it, expect, beforeAll, beforeEach, afterAll, afterEach } from 'vitest';
import request from 'supertest';
import path from 'node:path';
import os from 'node:os';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

import app from './app.ts';
import { initDb, getDb, createTodo } from './db.ts';
import { healthResponseSchema } from './schema.ts';

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

let tmpDir: string;
let dbPath: string;

beforeAll(() => {
  tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'todos-app-test-'));
  dbPath = path.join(tmpDir, 'test.db');
  initDb(dbPath);
});

beforeEach(() => {
  getDb().prepare('DELETE FROM todos').run();
});

afterAll(() => {
  getDb().close();
  fs.rmSync(tmpDir, { recursive: true, force: true });
});

describe('Security headers (helmet)', () => {
  it('sets common helmet hardening headers on a typical response', async () => {
    const response = await request(app).get('/api/health');
    expect(response.headers['x-content-type-options']).toBe('nosniff');
    expect(response.headers['x-frame-options']).toBe('SAMEORIGIN');
    expect(response.headers['x-dns-prefetch-control']).toBe('off');
    expect(response.headers['content-security-policy']).toBeDefined();
  });
});

describe('GET /api/health', () => {
  it('returns 200 with status ok, db ok, and an ISO 8601 timestamp when the DB is healthy', async () => {
    const response = await request(app).get('/api/health');
    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({ status: 'ok', db: 'ok' });
    expect(typeof response.body.timestamp).toBe('string');
    expect(new Date(response.body.timestamp).toISOString()).toBe(response.body.timestamp);
  });

  it('response body conforms to healthResponseSchema with no extra keys', async () => {
    const response = await request(app).get('/api/health');
    expect(Object.keys(response.body).sort()).toEqual(['db', 'status', 'timestamp']);
    const parsed = healthResponseSchema.safeParse(response.body);
    expect(parsed.success).toBe(true);
  });

  it('responds within the 50ms target documented in Story 4.1 (NFR — health endpoint latency)', async () => {
    const start = performance.now();
    const response = await request(app).get('/api/health');
    const elapsedMs = performance.now() - start;
    expect(response.status).toBe(200);
    expect(elapsedMs).toBeLessThan(50);
  });
});

describe('GET /api/todos', () => {
  it('returns 200 with an empty array when no todos exist', async () => {
    const response = await request(app).get('/api/todos');
    expect(response.status).toBe(200);
    expect(response.body).toEqual([]);
  });

  it('returns 200 with seeded todos in camelCase, ordered by created_at DESC', async () => {
    createTodo('id-a', 'first', '2026-01-01T00:00:00.000Z');
    createTodo('id-b', 'second', '2026-02-01T00:00:00.000Z');
    createTodo('id-c', 'third', '2026-03-01T00:00:00.000Z');

    const response = await request(app).get('/api/todos');
    expect(response.status).toBe(200);
    expect(response.body).toHaveLength(3);
    expect(response.body.map((t: { id: string }) => t.id)).toEqual(['id-c', 'id-b', 'id-a']);

    for (const todo of response.body) {
      expect(todo).toHaveProperty('createdAt');
      expect(todo).not.toHaveProperty('created_at');
      expect(typeof todo.completed).toBe('boolean');
    }
  });
});

describe('POST /api/todos', () => {
  it('returns 201 with a correctly shaped Todo for a valid body and persists it', async () => {
    const response = await request(app).post('/api/todos').send({ description: 'Buy groceries' });

    expect(response.status).toBe(201);
    expect(response.body).toMatchObject({
      description: 'Buy groceries',
      completed: false,
    });
    expect(response.body.id).toMatch(UUID_REGEX);
    expect(typeof response.body.createdAt).toBe('string');
    expect(new Date(response.body.createdAt).toISOString()).toBe(response.body.createdAt);

    const getResponse = await request(app).get('/api/todos');
    expect(getResponse.status).toBe(200);
    expect(getResponse.body).toHaveLength(1);
    expect(getResponse.body[0].id).toBe(response.body.id);
  });

  it('returns 201 for a description at the 500-char boundary', async () => {
    const description = 'x'.repeat(500);
    const response = await request(app).post('/api/todos').send({ description });
    expect(response.status).toBe(201);
    expect(response.body.description).toBe(description);
  });

  it('returns 400 VALIDATION_ERROR when body contains unknown fields like id or completed', async () => {
    const response = await request(app).post('/api/todos').send({
      description: 'ok',
      id: 'client-supplied-id',
      completed: true,
    });

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('returns 400 VALIDATION_ERROR for empty description', async () => {
    const response = await request(app).post('/api/todos').send({ description: '' });
    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('VALIDATION_ERROR');
    expect(response.body.error.message).toBe('Description must not be empty');
  });

  it('returns 400 VALIDATION_ERROR for whitespace-only description', async () => {
    const response = await request(app).post('/api/todos').send({ description: '   ' });
    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('VALIDATION_ERROR');
    expect(response.body.error.message).toBe('Description must not be empty');
  });

  it('returns 400 VALIDATION_ERROR when description field is missing', async () => {
    const response = await request(app).post('/api/todos').send({});
    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('returns 400 VALIDATION_ERROR when description is not a string', async () => {
    const response = await request(app).post('/api/todos').send({ description: 42 });
    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('returns 400 VALIDATION_ERROR when description exceeds 500 chars', async () => {
    const response = await request(app)
      .post('/api/todos')
      .send({ description: 'x'.repeat(501) });
    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('returns a 4xx/5xx error response for malformed JSON body', async () => {
    const response = await request(app)
      .post('/api/todos')
      .set('Content-Type', 'application/json')
      .send('{"description": "broken');

    expect(response.status).toBeGreaterThanOrEqual(400);
    expect(response.status).toBeLessThan(600);
    expect(response.body).toHaveProperty('error');
  });
});

describe('PATCH /api/todos/:id', () => {
  it('returns 200 with the updated todo when toggling an existing row to completed', async () => {
    createTodo('id-1', 'Buy groceries', '2026-04-22T09:00:00.000Z');

    const response = await request(app).patch('/api/todos/id-1').send({ completed: true });

    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({
      id: 'id-1',
      description: 'Buy groceries',
      completed: true,
      createdAt: '2026-04-22T09:00:00.000Z',
    });
  });

  it('returns 200 and flips completed back to false on a subsequent PATCH', async () => {
    createTodo('id-1', 'Buy groceries', '2026-04-22T09:00:00.000Z');

    await request(app).patch('/api/todos/id-1').send({ completed: true });
    const response = await request(app).patch('/api/todos/id-1').send({ completed: false });

    expect(response.status).toBe(200);
    expect(response.body.completed).toBe(false);
    expect(response.body.id).toBe('id-1');
    expect(response.body.description).toBe('Buy groceries');
  });

  it('round-trips through the DB — a GET after PATCH reflects the new completed value', async () => {
    createTodo('id-1', 'Buy groceries', '2026-04-22T09:00:00.000Z');

    await request(app).patch('/api/todos/id-1').send({ completed: true });
    const listed = await request(app).get('/api/todos');

    expect(listed.status).toBe(200);
    const found = listed.body.find((t: { id: string }) => t.id === 'id-1');
    expect(found).toBeDefined();
    expect(found.completed).toBe(true);
  });

  it('returns 404 NOT_FOUND when the id does not exist', async () => {
    const response = await request(app)
      .patch('/api/todos/00000000-0000-0000-0000-000000000000')
      .send({ completed: true });

    expect(response.status).toBe(404);
    expect(response.body.error.code).toBe('NOT_FOUND');
    expect(response.body.error.message).toBe('Todo not found');
  });

  it('returns 400 VALIDATION_ERROR when body is missing completed', async () => {
    createTodo('id-1', 'Buy groceries', '2026-04-22T09:00:00.000Z');

    const response = await request(app).patch('/api/todos/id-1').send({});

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('returns 400 VALIDATION_ERROR when completed is not a boolean', async () => {
    createTodo('id-1', 'Buy groceries', '2026-04-22T09:00:00.000Z');

    const response = await request(app).patch('/api/todos/id-1').send({ completed: 'true' });

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('returns 400 VALIDATION_ERROR when body contains unknown fields alongside completed', async () => {
    createTodo('id-1', 'Buy groceries', '2026-04-22T09:00:00.000Z');

    const response = await request(app)
      .patch('/api/todos/id-1')
      .send({ completed: true, description: 'hijack' });

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('returns 400 VALIDATION_ERROR when body contains only unknown fields', async () => {
    createTodo('id-1', 'Buy groceries', '2026-04-22T09:00:00.000Z');

    const response = await request(app).patch('/api/todos/id-1').send({ description: 'hijack' });

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('does not mutate createdAt when PATCH updates completed', async () => {
    const originalCreatedAt = '2026-04-22T09:00:00.000Z';
    createTodo('id-1', 'Buy groceries', originalCreatedAt);

    const patched = await request(app).patch('/api/todos/id-1').send({ completed: true });
    expect(patched.body.createdAt).toBe(originalCreatedAt);

    const listed = await request(app).get('/api/todos');
    const found = listed.body.find((t: { id: string }) => t.id === 'id-1');
    expect(found.createdAt).toBe(originalCreatedAt);
  });
});

describe('DELETE /api/todos/:id', () => {
  it('returns 204 with an empty body on a successful delete', async () => {
    createTodo('id-1', 'Buy groceries', '2026-04-22T09:00:00.000Z');

    const response = await request(app).delete('/api/todos/id-1');

    expect(response.status).toBe(204);
    expect(response.body).toEqual({});
    expect(response.text).toBe('');

    const listed = await request(app).get('/api/todos');
    expect(listed.body).toEqual([]);
  });

  it('returns 404 NOT_FOUND when the id does not exist', async () => {
    const response = await request(app).delete('/api/todos/00000000-0000-0000-0000-000000000000');

    expect(response.status).toBe(404);
    expect(response.body.error.code).toBe('NOT_FOUND');
    expect(response.body.error.message).toBe('Todo not found');
  });

  it('is idempotent — a second DELETE on the same id returns 404', async () => {
    createTodo('id-1', 'Buy groceries', '2026-04-22T09:00:00.000Z');

    const first = await request(app).delete('/api/todos/id-1');
    expect(first.status).toBe(204);

    const second = await request(app).delete('/api/todos/id-1');
    expect(second.status).toBe(404);
    expect(second.body.error.code).toBe('NOT_FOUND');
    expect(second.body.error.message).toBe('Todo not found');
  });

  it('leaves other rows untouched when one is deleted', async () => {
    createTodo('id-keep', 'Keep me', '2026-04-22T09:00:00.000Z');
    createTodo('id-delete', 'Delete me', '2026-04-22T10:00:00.000Z');

    const response = await request(app).delete('/api/todos/id-delete');
    expect(response.status).toBe(204);

    const listed = await request(app).get('/api/todos');
    expect(listed.body).toHaveLength(1);
    expect(listed.body[0].id).toBe('id-keep');
  });

  it('does not return a body envelope on a successful delete', async () => {
    createTodo('id-1', 'Buy groceries', '2026-04-22T09:00:00.000Z');

    const response = await request(app).delete('/api/todos/id-1');

    expect(response.status).toBe(204);
    expect(response.body).not.toHaveProperty('error');
    expect(response.text).toBe('');
  });
});

describe('Static client serving (fs.existsSync guard)', () => {
  // The static + SPA fallback block in app.ts is gated on
  // `fs.existsSync(<repo>/client/dist)`. The test asserts behavior consistent
  // with whichever state the workspace is in at test time:
  //   - no client/dist (typical vitest run): GET / → 404 (block skipped)
  //   - client/dist present (after `npm run build`): GET / → 200 text/html
  const __filename = fileURLToPath(import.meta.url);
  const clientDistPath = path.resolve(path.dirname(__filename), '..', '..', 'client', 'dist');
  const clientDistExists = fs.existsSync(clientDistPath);

  it(`GET / matches static-serving guard (clientDistExists=${String(clientDistExists)})`, async () => {
    const response = await request(app).get('/');
    if (clientDistExists) {
      expect(response.status).toBe(200);
      expect(response.headers['content-type']).toMatch(/text\/html/);
    } else {
      expect(response.status).toBe(404);
    }
  });

  it('does not let SPA fallback shadow unknown /api/* routes', async () => {
    const response = await request(app).get('/api/this-route-does-not-exist');
    expect(response.status).toBe(404);
    // Whether client/dist exists or not, the SPA fallback short-circuits on
    // /api/* and lets Express's default 404 handle it.
  });
});

describe('GET /api/health (DB failure mode)', () => {
  let failTmpDir: string;
  let failDbPath: string;

  beforeAll(() => {
    failTmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'todos-health-fail-'));
    failDbPath = path.join(failTmpDir, 'fail.db');
  });

  afterAll(() => {
    fs.rmSync(failTmpDir, { recursive: true, force: true });
  });

  beforeEach(() => {
    getDb().close();
    initDb(failDbPath);
    getDb().close();
  });

  afterEach(() => {
    initDb(dbPath);
  });

  it('returns 503 with status degraded, db fail when the DB connection is closed', async () => {
    const response = await request(app).get('/api/health');
    expect(response.status).toBe(503);
    expect(response.body).toMatchObject({ status: 'degraded', db: 'fail' });
    expect(typeof response.body.timestamp).toBe('string');
    expect(new Date(response.body.timestamp).toISOString()).toBe(response.body.timestamp);
  });

  it('does not crash the process — a second request after the failure also returns 503', async () => {
    const first = await request(app).get('/api/health');
    const second = await request(app).get('/api/health');
    expect(first.status).toBe(503);
    expect(second.status).toBe(503);
    expect(second.body.status).toBe('degraded');
  });

  it('degraded response body conforms to healthResponseSchema', async () => {
    const response = await request(app).get('/api/health');
    const parsed = healthResponseSchema.safeParse(response.body);
    expect(parsed.success).toBe(true);
  });
});

// NFR2: server-side ops complete within 500ms in the background. Threshold from
// `_bmad-output/planning-artifacts/epics.md`. We sample p95 across the four
// CRUD verbs over a small batch — small in absolute terms but enough to catch
// regressions where a code path balloons past the budget on a developer laptop.
describe('Server response time (NFR2: <500ms p95)', () => {
  const SAMPLE = 20;
  const P95_BUDGET_MS = 500;

  function p95(samples: number[]): number {
    const sorted = [...samples].sort((a, b) => a - b);
    return sorted[Math.floor(sorted.length * 0.95) - 1] ?? sorted[sorted.length - 1];
  }

  async function timed(send: () => Promise<unknown>): Promise<number> {
    const start = performance.now();
    await send();
    return performance.now() - start;
  }

  it('GET /api/todos p95 stays under 500ms', async () => {
    for (let i = 0; i < 5; i++) createTodo(`seed-${i}`, `Task ${i}`, '2026-04-22T09:00:00.000Z');

    const samples: number[] = [];
    for (let i = 0; i < SAMPLE; i++) {
      samples.push(await timed(() => request(app).get('/api/todos')));
    }

    expect(p95(samples)).toBeLessThan(P95_BUDGET_MS);
  });

  it('POST /api/todos p95 stays under 500ms', async () => {
    const samples: number[] = [];
    for (let i = 0; i < SAMPLE; i++) {
      samples.push(
        await timed(() => request(app).post('/api/todos').send({ description: `Buy ${i}` })),
      );
    }

    expect(p95(samples)).toBeLessThan(P95_BUDGET_MS);
  });
});
