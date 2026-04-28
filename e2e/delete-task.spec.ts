import { test, expect } from '@playwright/test';

import { resetTodos } from './fixtures';

test.describe('Delete tasks', () => {
  test.beforeEach(async ({ request }) => {
    await resetTodos(request);
  });

  test('deletes an active task and the survivor remains in the Active section', async ({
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

    const deleteResponse = page.waitForResponse(
      (response) =>
        response.url().includes('/api/todos/') && response.request().method() === 'DELETE',
    );
    await page.getByRole('button', { name: 'Delete: Buy groceries' }).click();
    await deleteResponse;

    await expect(page.getByRole('listitem').filter({ hasText: 'Buy groceries' })).toHaveCount(0);
    await expect(page.getByRole('listitem').filter({ hasText: 'Read book' })).toBeVisible();
    await expect(page.getByRole('heading', { name: /active/i, level: 2 })).toBeVisible();
  });

  test('deletes a completed task and the Completed section unmounts when empty', async ({
    page,
  }) => {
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

    await expect(page.getByRole('heading', { name: /completed/i, level: 2 })).toBeVisible();

    const deleteResponse = page.waitForResponse(
      (response) =>
        response.url().includes('/api/todos/') && response.request().method() === 'DELETE',
    );
    await page.getByRole('button', { name: 'Delete: Buy groceries' }).click();
    await deleteResponse;

    await expect(page.getByRole('listitem').filter({ hasText: 'Buy groceries' })).toHaveCount(0);
    await expect(page.getByRole('heading', { name: /completed/i, level: 2 })).toHaveCount(0);
    await expect(page.getByText('No tasks yet — type one above to get started')).toBeVisible();
  });

  test('delete is keyboard-activatable and focus moves to the next delete button', async ({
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

    // The list orders by created_at DESC, so "Read book" (newer) is first and
    // "Buy groceries" is second. Deleting the first row should move focus to the
    // next row's delete button — i.e., "Delete: Buy groceries".
    await page.getByRole('button', { name: 'Delete: Read book' }).focus();

    const deleteResponse = page.waitForResponse(
      (response) =>
        response.url().includes('/api/todos/') && response.request().method() === 'DELETE',
    );
    await page.keyboard.press('Enter');
    await deleteResponse;

    await expect(page.getByRole('listitem').filter({ hasText: 'Read book' })).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Delete: Buy groceries' })).toBeFocused();
  });
});
