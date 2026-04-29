import { test, expect } from '@playwright/test';

import { resetTodos } from './fixtures';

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
      (response) => response.url().includes('/api/todos') && response.request().method() === 'POST',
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

  test('optimistic add reflects in the list within the NFR1 budget', async ({ page }) => {
    // NFR1: user-visible changes appear within 16ms of the user action,
    // independent of server response time. We use a generous 100ms budget
    // here to stay above input/render scheduling jitter on slower CI
    // hardware while still asserting "near-instant" UX. Threshold from
    // `_bmad-output/planning-artifacts/epics.md`.
    const NFR1_BUDGET_MS = 100;

    await page.goto('/');
    const input = page.getByPlaceholder('What needs to be done?');
    await expect(input).toBeVisible();
    await input.fill('latency probe');

    // Block the POST round-trip so the only thing on the critical path is the
    // optimistic UI update — what NFR1 actually constrains.
    await page.route('**/api/todos', (route) => {
      if (route.request().method() === 'POST') return; // never resolves
      return route.continue();
    });

    const start = Date.now();
    await input.press('Enter');
    await page.getByRole('listitem').filter({ hasText: 'latency probe' }).waitFor();
    const elapsedMs = Date.now() - start;

    expect(elapsedMs).toBeLessThan(NFR1_BUDGET_MS);
  });

  test('initial render lands within the 1s NFR4 budget', async ({ page }) => {
    // NFR4: initial page load renders the todo list within 1 second.
    // Threshold from `_bmad-output/planning-artifacts/epics.md`. We measure
    // from `goto` start to the first paint of the input field — a proxy
    // for the user's "the app is ready" perception.
    const NFR4_BUDGET_MS = 1000;

    const start = Date.now();
    await page.goto('/', { waitUntil: 'domcontentloaded' });
    await page.getByPlaceholder('What needs to be done?').waitFor({ state: 'visible' });
    const elapsedMs = Date.now() - start;

    expect(elapsedMs).toBeLessThan(NFR4_BUDGET_MS);
  });
});
