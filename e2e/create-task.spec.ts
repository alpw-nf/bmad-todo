import { test, expect, type APIRequestContext } from '@playwright/test';

interface ApiTodo {
  id: string;
  description: string;
  completed: boolean;
  createdAt: string;
}

async function resetTodos(request: APIRequestContext) {
  const listed = await request.get('/api/todos');
  if (!listed.ok()) {
    throw new Error(`resetTodos: GET /api/todos failed with status ${listed.status()}`);
  }
  const todos = (await listed.json()) as ApiTodo[];
  await Promise.all(todos.map((todo) => request.delete(`/api/todos/${todo.id}`)));
}

test.describe('Create and view tasks', () => {
  test.beforeEach(async ({ request }) => {
    await resetTodos(request);
  });

  test('user can add a task and see it appear instantly', async ({ page }) => {
    await page.goto('/');

    const input = page.getByPlaceholder('What needs to be done?');
    await expect(input).toBeVisible();

    await input.fill('Buy groceries');
    await input.press('Enter');

    const row = page.getByRole('listitem').filter({ hasText: 'Buy groceries' });
    await expect(row).toBeVisible();

    await expect(input).toHaveValue('');
    await expect(input).toBeFocused();
  });

  test('tasks persist across reload', async ({ page }) => {
    await page.goto('/');
    const input = page.getByPlaceholder('What needs to be done?');
    await input.fill('Read book');

    const postResponse = page.waitForResponse(
      (response) =>
        response.url().includes('/api/todos') && response.request().method() === 'POST',
    );
    await input.press('Enter');
    await postResponse;

    await expect(page.getByRole('listitem').filter({ hasText: 'Read book' })).toBeVisible();

    await page.reload();

    await expect(page.getByRole('listitem').filter({ hasText: 'Read book' })).toBeVisible();
  });

  test('empty submission shows an inline validation error and does not create a task', async ({
    page,
  }) => {
    await page.goto('/');
    const input = page.getByPlaceholder('What needs to be done?');

    await input.focus();
    await input.press('Enter');

    const alert = page.getByRole('alert');
    await expect(alert).toHaveText('Please enter a task description');

    await expect(page.getByRole('listitem')).toHaveCount(0);

    await input.type('a');
    await expect(alert).not.toBeVisible();
  });
});
