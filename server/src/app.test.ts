import { describe, it, expect, beforeAll, beforeEach, afterAll } from 'vitest';
import request from 'supertest';
import path from 'node:path';
import os from 'node:os';
import fs from 'node:fs';

import app from './app.ts';
import { initDb, getDb, createTodo } from './db.ts';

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
