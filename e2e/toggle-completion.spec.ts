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

test.describe('Toggle task completion', () => {
  test.beforeEach(async ({ request }) => {
    await resetTodos(request);
  });

  test("toggling an active task marks it completed with aria-checked='true' and strikethrough", async ({
    page,
  }) => {
    await page.goto('/');

    const input = page.getByPlaceholder('What needs to be done?');
    await input.fill('Buy groceries');

    const postResponse = page.waitForResponse(
      (response) => response.url().includes('/api/todos') && response.request().method() === 'POST',
    );
    await input.press('Enter');
    await postResponse;

    const toggle = page.getByRole('checkbox', { name: /Mark Buy groceries as complete/ });
    await expect(toggle).toHaveAttribute('aria-checked', 'false');

    const patchResponse = page.waitForResponse(
      (response) =>
        response.url().includes('/api/todos/') && response.request().method() === 'PATCH',
    );
    await toggle.click();
    const patched = await patchResponse;
    expect(patched.request().postDataJSON()).toEqual({ completed: true });

    const checkedToggle = page.getByRole('checkbox', {
      name: /Mark Buy groceries as incomplete/,
    });
    await expect(checkedToggle).toHaveAttribute('aria-checked', 'true');

    const row = page.getByRole('listitem').filter({ hasText: 'Buy groceries' });
    await expect(row.locator('p').first()).toHaveClass(/line-through/);
  });

  test('toggling a completed task reverts it to active', async ({ page }) => {
    await page.goto('/');

    const input = page.getByPlaceholder('What needs to be done?');
    await input.fill('Buy groceries');

    const postResponse = page.waitForResponse(
      (response) => response.url().includes('/api/todos') && response.request().method() === 'POST',
    );
    await input.press('Enter');
    await postResponse;

    const uncheckedToggle = page.getByRole('checkbox', {
      name: /Mark Buy groceries as complete/,
    });

    const firstPatch = page.waitForResponse(
      (response) =>
        response.url().includes('/api/todos/') && response.request().method() === 'PATCH',
    );
    await uncheckedToggle.click();
    const firstPatched = await firstPatch;
    expect(firstPatched.request().postDataJSON()).toEqual({ completed: true });

    const checkedToggle = page.getByRole('checkbox', {
      name: /Mark Buy groceries as incomplete/,
    });

    const secondPatch = page.waitForResponse(
      (response) =>
        response.url().includes('/api/todos/') && response.request().method() === 'PATCH',
    );
    await checkedToggle.click();
    const secondPatched = await secondPatch;
    expect(secondPatched.request().postDataJSON()).toEqual({ completed: false });

    const revertedToggle = page.getByRole('checkbox', {
      name: /Mark Buy groceries as complete/,
    });
    await expect(revertedToggle).toHaveAttribute('aria-checked', 'false');

    const row = page.getByRole('listitem').filter({ hasText: 'Buy groceries' });
    await expect(row.locator('p').first()).not.toHaveClass(/line-through/);
  });

  test('completion state persists across reload', async ({ page }) => {
    await page.goto('/');

    const input = page.getByPlaceholder('What needs to be done?');
    await input.fill('Buy groceries');

    const postResponse = page.waitForResponse(
      (response) => response.url().includes('/api/todos') && response.request().method() === 'POST',
    );
    await input.press('Enter');
    await postResponse;

    const patchResponse = page.waitForResponse(
      (response) =>
        response.url().includes('/api/todos/') && response.request().method() === 'PATCH',
    );
    await page.getByRole('checkbox', { name: /Mark Buy groceries as complete/ }).click();
    await patchResponse;

    await page.reload();

    const persistedToggle = page.getByRole('checkbox', {
      name: /Mark Buy groceries as incomplete/,
    });
    await expect(persistedToggle).toHaveAttribute('aria-checked', 'true');
  });
});
