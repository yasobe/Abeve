import { expect, test } from '@playwright/test';

test('visitor opens the site and reaches the dashboard', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
  await page.getByRole('link', { name: 'לדשבורד' }).click();
  await expect(page.getByRole('heading', { name: 'דשבורד' })).toBeVisible();
  await expect(page.getByRole('note')).toContainText('נתונים זמניים');
  await expect(page.getByRole('listitem')).toHaveCount(2);
});

test('pages are sent with security headers', async ({ request }) => {
  const headers = (await request.get('/')).headers();
  expect(headers['x-frame-options']).toBe('DENY');
  expect(headers['x-content-type-options']).toBe('nosniff');
  expect(headers['x-powered-by']).toBeUndefined();
});
