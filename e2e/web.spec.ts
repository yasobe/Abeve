import { expect, test } from '@playwright/test';
import { expectAccessible } from './accessibility';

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

test('a visitor changes the language, and it stays on every page', async ({ page }) => {
  const html = page.locator('html');
  await page.goto('/');
  await expect(page).toHaveTitle('שם המוצר ייקבע בהמשך');
  await expectAccessible(page);
  await page.getByRole('button', { name: 'English' }).click();
  await expect(html).toHaveAttribute('dir', 'ltr');
  await expect(html).toHaveAttribute('lang', 'en');
  await expect(page).toHaveTitle('Product name to be decided');
  await expectAccessible(page);

  await page.getByRole('link', { name: 'To the dashboard' }).click();
  await expect(page.getByRole('heading', { name: 'Dashboard' })).toBeVisible();
  await expectAccessible(page);

  await page.goto('/nothing-here');
  await expect(page.getByRole('heading', { name: 'Page not found' })).toBeVisible();
  await expectAccessible(page);
  await page.getByRole('button', { name: 'עברית' }).click();
  await expect(page.getByRole('heading', { name: 'הדף לא נמצא' })).toBeVisible();
  await expect(html).toHaveAttribute('dir', 'rtl');
});

test('a language that does not exist changes nothing', async ({ page, context, baseURL }) => {
  await context.addCookies([{ name: 'locale', value: '"><script>', url: baseURL ?? '' }]);
  await page.goto('/');
  await expect(page.locator('html')).toHaveAttribute('lang', 'he');
});

test('text can be twice as large without being cut', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 640 });
  for (const path of ['/', '/dashboard']) {
    await page.goto(path);
    const before = await page.locator('h1').evaluate((h1) => getComputedStyle(h1).fontSize);
    await page.addStyleTag({ content: 'html { font-size: 200% }' });
    const after = await page.locator('h1').evaluate((h1) => getComputedStyle(h1).fontSize);
    expect(parseFloat(after)).toBe(parseFloat(before) * 2);
    const width = await page.evaluate(() => document.documentElement.scrollWidth);
    expect(width).toBeLessThanOrEqual(360);
  }
});
