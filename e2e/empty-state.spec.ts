import { test, expect } from '@playwright/test';

import { resetTodos } from './fixtures';

test.describe('Empty states', () => {
  test.beforeEach(async ({ request }) => {
    await resetTodos(request);
  });

  test('shows the full-empty message on cold load with zero tasks', async ({ page }) => {
    await page.goto('/');

    await expect(
      page.getByText('No tasks yet — type one above to get started', { exact: true }),
    ).toBeVisible();
    await expect(page.getByRole('heading', { level: 2 })).toHaveCount(0);
  });

  test('returns to the full-empty message after deleting the last task', async ({ page }) => {
    await page.goto('/');

    const input = page.getByPlaceholder('What needs to be done?');

    const postResponse = page.waitForResponse(
      (response) => response.url().includes('/api/todos') && response.request().method() === 'POST',
    );
    await input.fill('Buy groceries');
    await input.press('Enter');
    await postResponse;

    const deleteResponse = page.waitForResponse(
      (response) =>
        response.url().includes('/api/todos/') && response.request().method() === 'DELETE',
    );
    await page.getByRole('button', { name: 'Delete: Buy groceries' }).click();
    await deleteResponse;

    await expect(
      page.getByText('No tasks yet — type one above to get started', { exact: true }),
    ).toBeVisible();
    await expect(page.getByText(/^No tasks yet$/)).toHaveCount(0);
  });

  test('shows the active-empty message when only completed tasks exist', async ({ page }) => {
    await page.goto('/');

    const input = page.getByPlaceholder('What needs to be done?');

    const postResponse = page.waitForResponse(
      (response) => response.url().includes('/api/todos') && response.request().method() === 'POST',
    );
    await input.fill('Buy groceries');
    await input.press('Enter');
    await postResponse;

    const patchResponse = page.waitForResponse(
      (response) =>
        response.url().includes('/api/todos/') && response.request().method() === 'PATCH',
    );
    await page.getByRole('checkbox', { name: /Mark Buy groceries as complete/ }).click();
    await patchResponse;

    await expect(page.getByRole('heading', { name: /active/i, level: 2 })).toBeVisible();
    await expect(
      page.locator('section[aria-labelledby="active-heading"]').getByText('All caught up!'),
    ).toBeVisible();
    await expect(
      page.locator('section[aria-labelledby="completed-heading"]').getByText('Buy groceries'),
    ).toBeVisible();
  });
});
