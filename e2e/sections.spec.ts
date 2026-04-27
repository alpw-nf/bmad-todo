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

test.describe('Active and Completed sections', () => {
  test.beforeEach(async ({ request }) => {
    await resetTodos(request);
  });

  test('renders Active and Completed section headers when both lists are populated', async ({
    page,
  }) => {
    await page.goto('/');

    const input = page.getByPlaceholder('What needs to be done?');

    const firstPost = page.waitForResponse(
      (response) => response.url().includes('/api/todos') && response.request().method() === 'POST',
    );
    await input.fill('Buy groceries');
    await input.press('Enter');
    await firstPost;

    const secondPost = page.waitForResponse(
      (response) => response.url().includes('/api/todos') && response.request().method() === 'POST',
    );
    await input.fill('Read book');
    await input.press('Enter');
    await secondPost;

    const patchResponse = page.waitForResponse(
      (response) =>
        response.url().includes('/api/todos/') && response.request().method() === 'PATCH',
    );
    await page.getByRole('checkbox', { name: /Mark Buy groceries as complete/ }).click();
    await patchResponse;

    await expect(page.getByRole('heading', { name: /active/i, level: 2 })).toBeVisible();
    await expect(page.getByRole('heading', { name: /completed/i, level: 2 })).toBeVisible();

    const activeSection = page.locator('section[aria-labelledby="active-heading"]');
    const completedSection = page.locator('section[aria-labelledby="completed-heading"]');

    await expect(
      activeSection.getByRole('listitem').filter({ hasText: 'Read book' }),
    ).toBeVisible();
    await expect(
      completedSection.getByRole('listitem').filter({ hasText: 'Buy groceries' }),
    ).toBeVisible();
    await expect(
      activeSection.getByRole('listitem').filter({ hasText: 'Buy groceries' }),
    ).toHaveCount(0);
    await expect(
      completedSection.getByRole('listitem').filter({ hasText: 'Read book' }),
    ).toHaveCount(0);
  });

  test('toggling a completed task back to active hides the Completed section', async ({ page }) => {
    await page.goto('/');

    const input = page.getByPlaceholder('What needs to be done?');

    const postResponse = page.waitForResponse(
      (response) => response.url().includes('/api/todos') && response.request().method() === 'POST',
    );
    await input.fill('Buy groceries');
    await input.press('Enter');
    await postResponse;

    const firstPatch = page.waitForResponse(
      (response) =>
        response.url().includes('/api/todos/') && response.request().method() === 'PATCH',
    );
    await page.getByRole('checkbox', { name: /Mark Buy groceries as complete/ }).click();
    const firstPatched = await firstPatch;
    expect(firstPatched.request().postDataJSON()).toEqual({ completed: true });

    await expect(page.getByRole('heading', { name: /completed/i, level: 2 })).toBeVisible();

    const secondPatch = page.waitForResponse(
      (response) =>
        response.url().includes('/api/todos/') && response.request().method() === 'PATCH',
    );
    await page.getByRole('checkbox', { name: /Mark Buy groceries as incomplete/ }).click();
    const secondPatched = await secondPatch;
    expect(secondPatched.request().postDataJSON()).toEqual({ completed: false });

    await expect(page.getByRole('heading', { name: /active/i, level: 2 })).toBeVisible();
    await expect(page.getByRole('heading', { name: /completed/i, level: 2 })).toHaveCount(0);
  });
});
