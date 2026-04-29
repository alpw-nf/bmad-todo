import { test, expect } from '@playwright/test';

interface ApiTodo {
  id: string;
  description: string;
  completed: boolean;
  createdAt: string;
}

const SMOKE_PREFIX = 'docker-smoke-';

test.describe('Docker Compose stack — smoke tests', () => {
  test.afterAll(async ({ request }) => {
    const list = await request.get('/api/todos');
    if (!list.ok()) return;
    const todos = (await list.json()) as ApiTodo[];
    await Promise.all(
      todos
        .filter((t) => t.description.startsWith(SMOKE_PREFIX))
        .map((t) => request.delete(`/api/todos/${t.id}`)),
    );
  });

  test('GET /api/health returns 200 with healthy JSON shape', async ({ request }) => {
    const response = await request.get('/api/health');
    expect(response.status()).toBe(200);
    expect(response.headers()['content-type']).toContain('application/json');

    const body = await response.json();
    expect(body).toMatchObject({ status: 'ok', db: 'ok' });
    expect(typeof body.timestamp).toBe('string');
    expect(new Date(body.timestamp).toISOString()).toBe(body.timestamp);
    expect(Object.keys(body).sort()).toEqual(['db', 'status', 'timestamp']);
  });

  test('GET / returns the static-served React shell', async ({ request }) => {
    const response = await request.get('/');
    expect(response.status()).toBe(200);
    expect(response.headers()['content-type']).toMatch(/text\/html/);
    const body = await response.text();
    // Vite emits a known marker in the index.html shell — root div.
    expect(body).toContain('<div id="root">');
  });

  test('full CRUD round-trip via the JSON API', async ({ request }) => {
    const description = `${SMOKE_PREFIX}${Date.now()}`;

    // Create
    const created = await request.post('/api/todos', { data: { description } });
    expect(created.status()).toBe(201);
    const todo = (await created.json()) as ApiTodo;
    expect(todo.description).toBe(description);
    expect(typeof todo.id).toBe('string');

    // List — find it
    const list = await request.get('/api/todos');
    expect(list.status()).toBe(200);
    const todos = (await list.json()) as ApiTodo[];
    expect(todos.find((t) => t.id === todo.id)?.description).toBe(description);

    // Delete
    const deleted = await request.delete(`/api/todos/${todo.id}`);
    expect(deleted.status()).toBe(204);

    // List again — gone
    const listAfter = await request.get('/api/todos');
    const todosAfter = (await listAfter.json()) as ApiTodo[];
    expect(todosAfter.find((t) => t.id === todo.id)).toBeUndefined();
  });
});
