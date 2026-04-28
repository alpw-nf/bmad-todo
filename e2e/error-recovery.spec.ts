import { test, expect } from '@playwright/test';

import { resetTodos } from './fixtures';

test.describe('Error recovery', () => {
  test.beforeEach(async ({ request }) => {
    await resetTodos(request);
  });

  test('shows fetch ErrorState then recovers when Retry succeeds', async ({ page }) => {
    let getCount = 0;
    await page.route('/api/todos', async (route) => {
      if (route.request().method() === 'GET') {
        getCount += 1;
        if (getCount === 1) {
          await route.fulfill({
            status: 500,
            contentType: 'application/json',
            body: JSON.stringify({ error: { code: 'INTERNAL_ERROR', message: 'boom' } }),
          });
          return;
        }
      }
      await route.continue();
    });

    await page.goto('/');

    await expect(
      page.getByText("Couldn't load your tasks — please try again", { exact: true }),
    ).toBeVisible();
    await expect(page.getByRole('button', { name: 'Retry' })).toBeVisible();

    await page.getByRole('button', { name: 'Retry' }).click();

    await expect(
      page.getByText('No tasks yet — type one above to get started', { exact: true }),
    ).toBeVisible();
  });

  test('renders inline action ErrorState when POST fails and reverts the optimistic row', async ({
    page,
  }) => {
    let postCount = 0;
    await page.route('/api/todos', async (route) => {
      if (route.request().method() === 'POST') {
        postCount += 1;
        if (postCount === 1) {
          await route.fulfill({
            status: 500,
            contentType: 'application/json',
            body: JSON.stringify({ error: { code: 'INTERNAL_ERROR', message: 'boom' } }),
          });
          return;
        }
      }
      await route.continue();
    });

    await page.goto('/');

    const input = page.getByPlaceholder('What needs to be done?');
    await input.fill('Buy groceries');
    await input.press('Enter');

    await expect(
      page.getByText("Couldn't add your task — try again", { exact: true }),
    ).toBeVisible();
    await expect(page.getByText('Buy groceries')).toHaveCount(0);
    await expect(
      page.getByText('No tasks yet — type one above to get started', { exact: true }),
    ).toBeVisible();
  });

  test('inline action ErrorState auto-dismisses within 6 seconds', async ({ page }) => {
    let postCount = 0;
    await page.route('/api/todos', async (route) => {
      if (route.request().method() === 'POST') {
        postCount += 1;
        if (postCount === 1) {
          await route.fulfill({
            status: 500,
            contentType: 'application/json',
            body: JSON.stringify({ error: { code: 'INTERNAL_ERROR', message: 'boom' } }),
          });
          return;
        }
      }
      await route.continue();
    });

    await page.goto('/');

    const input = page.getByPlaceholder('What needs to be done?');
    await input.fill('Buy groceries');
    await input.press('Enter');

    await expect(
      page.getByText("Couldn't add your task — try again", { exact: true }),
    ).toBeVisible();
    await expect(page.getByText("Couldn't add your task — try again", { exact: true })).toBeHidden({
      timeout: 6_000,
    });
  });
});
