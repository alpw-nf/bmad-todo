import { test, expect } from '@playwright/test';

import { resetTodos } from './fixtures';

// Security regression suite. Inherent protection comes from React's text-node
// escaping and better-sqlite3's prepared statements; these tests pin that
// contract so a future regression (e.g. dangerouslySetInnerHTML, raw SQL)
// fails loudly. Aligns with NFR5/NFR7 and the NFR-assessment recommendation
// for "3-5 XSS/SQLi regression tests".

test.describe('Security — XSS / SQLi regression', () => {
  test.beforeEach(async ({ request }) => {
    await resetTodos(request);
  });

  test('script payload in description is rendered as text, not executed', async ({ page }) => {
    const payload = '<script>window.__pwned__ = true</script>hello';
    let dialogFired = false;
    page.on('dialog', async (dialog) => {
      dialogFired = true;
      await dialog.dismiss();
    });

    await page.goto('/');
    await page.getByPlaceholder('What needs to be done?').fill(payload);
    await page.getByPlaceholder('What needs to be done?').press('Enter');

    const row = page.getByRole('listitem').filter({ hasText: 'hello' });
    await expect(row).toBeVisible();

    // Sentinel never set → script never executed
    expect(await page.evaluate(() => (window as unknown as { __pwned__?: true }).__pwned__)).toBe(
      undefined,
    );
    expect(dialogFired).toBe(false);

    // The literal string is present, not the parsed script tag
    const html = await row.innerHTML();
    expect(html).not.toContain('<script>');
    expect(html).toContain('&lt;script&gt;');
  });

  test('img onerror payload in description does not fire', async ({ page }) => {
    const payload = '<img src=x onerror=window.__xss__=1>buy bread';
    await page.goto('/');
    await page.getByPlaceholder('What needs to be done?').fill(payload);
    await page.getByPlaceholder('What needs to be done?').press('Enter');

    await expect(page.getByRole('listitem').filter({ hasText: 'buy bread' })).toBeVisible();
    expect(await page.evaluate(() => (window as unknown as { __xss__?: 1 }).__xss__)).toBe(
      undefined,
    );
  });

  test('SQL-injection-shaped description is stored verbatim, not interpreted', async ({
    page,
    request,
  }) => {
    const payload = "'; DROP TABLE todos; --";

    // Seed two ordinary todos before the attack so we can verify they survive
    await request.post('/api/todos', { data: { description: 'survivor 1' } });
    await request.post('/api/todos', { data: { description: 'survivor 2' } });

    const attack = await request.post('/api/todos', { data: { description: payload } });
    expect(attack.status()).toBe(201);
    const stored = (await attack.json()) as { description: string };
    expect(stored.description).toBe(payload);

    // Table still exists and earlier rows are untouched
    const listed = await request.get('/api/todos');
    expect(listed.status()).toBe(200);
    const rows = (await listed.json()) as Array<{ description: string }>;
    expect(rows.map((r) => r.description)).toEqual(
      expect.arrayContaining(['survivor 1', 'survivor 2', payload]),
    );

    // And the UI renders the payload as plain text
    await page.goto('/');
    await expect(page.getByRole('listitem').filter({ hasText: payload })).toBeVisible();
  });

  test('API rejects unknown body fields with VALIDATION_ERROR (Zod strict)', async ({
    request,
  }) => {
    // Reinforces NFR5/NFR7 from the API surface — a covert field like
    // `id` or `completed` on POST must never be silently accepted.
    const response = await request.post('/api/todos', {
      data: { description: 'legit task', id: 'attacker-controlled', completed: true },
    });
    expect(response.status()).toBe(400);
    const body = (await response.json()) as { error?: { code?: string } };
    expect(body.error?.code).toBe('VALIDATION_ERROR');
  });
});
