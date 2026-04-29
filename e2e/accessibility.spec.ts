import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

import { resetTodos } from './fixtures';

// NFR8 (semantic HTML), NFR9 (keyboard), NFR10 (WCAG AA contrast),
// NFR11 (ARIA), UX-DR14 (screen reader). axe-core covers these via the
// 'wcag2a', 'wcag2aa', and 'wcag21aa' rule tags. Each app state is scanned
// because contrast / aria violations can be state-specific (e.g. only in
// the error variant).

test.describe('Accessibility (WCAG AA via axe-core)', () => {
  test.beforeEach(async ({ request }) => {
    await resetTodos(request);
  });

  async function scan(page: import('@playwright/test').Page) {
    // Disable in-flight animations *after* navigation so axe scans the
    // resting paint (mid-fade opacity blends foreground/background and
    // produces false-positive contrast violations).
    await page.addStyleTag({
      content: `*, *::before, *::after { animation: none !important; transition: none !important; }`,
    });
    const results = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21aa'])
      .analyze();
    return results.violations;
  }

  test('full empty state is WCAG AA clean', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByText(/No tasks yet/i)).toBeVisible();
    expect(await scan(page)).toEqual([]);
  });

  test('populated list with active and completed sections is WCAG AA clean', async ({
    page,
    request,
  }) => {
    await request.post('/api/todos', { data: { description: 'Buy groceries' } });
    const second = await request.post('/api/todos', { data: { description: 'Read book' } });
    const secondJson = (await second.json()) as { id: string };
    await request.patch(`/api/todos/${secondJson.id}`, { data: { completed: true } });

    await page.goto('/');
    await expect(page.getByRole('listitem').filter({ hasText: 'Buy groceries' })).toBeVisible();
    await expect(page.getByRole('listitem').filter({ hasText: 'Read book' })).toBeVisible();

    expect(await scan(page)).toEqual([]);
  });

  test('input validation error state is WCAG AA clean', async ({ page }) => {
    await page.goto('/');
    const input = page.getByPlaceholder('What needs to be done?');
    await input.focus();
    await input.press('Enter');
    await expect(page.getByRole('alert')).toBeVisible();

    expect(await scan(page)).toEqual([]);
  });
});
