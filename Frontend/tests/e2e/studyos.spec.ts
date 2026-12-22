import { expect, test } from '@playwright/test';

test.describe('StudyOS landing page', () => {
  test.skip(!process.env.E2E_BASE_URL, 'Set E2E_BASE_URL to a running frontend to run E2E specs.');

  test('renders the landing page and opens the auth form', async ({ page }) => {
    const consoleErrors: string[] = [];
    page.on('pageerror', (error) => consoleErrors.push(error.message));

    await page.goto('/');
    await expect(page.locator('h1')).toContainText('Learn Smarter');
    await expect(page.getByRole('button', { name: /get started free/i })).toBeVisible();
    await expect(page.getByRole('button', { name: /view demo workspace/i })).toBeVisible();

    await page.getByRole('button', { name: /get started free/i }).click();
    await expect(page.getByRole('button', { name: /create (student )?account|sign up/i })).toBeVisible();

    expect(consoleErrors).toEqual([]);
  });
});
