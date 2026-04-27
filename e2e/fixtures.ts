import type { APIRequestContext } from '@playwright/test';

export interface ApiTodo {
  id: string;
  description: string;
  completed: boolean;
  createdAt: string;
}

export async function resetTodos(request: APIRequestContext): Promise<void> {
  const listed = await request.get('/api/todos');
  if (!listed.ok()) {
    throw new Error(`resetTodos: GET /api/todos failed with status ${listed.status()}`);
  }
  const todos = (await listed.json()) as ApiTodo[];
  await Promise.all(todos.map((todo) => request.delete(`/api/todos/${todo.id}`)));
}
