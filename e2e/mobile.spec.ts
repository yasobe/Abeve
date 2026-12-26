import { expect, test } from '@playwright/test';

test('the app starts and shows items', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));

  await page.goto('/');
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
  await expect(page.getByText('Item ראשון')).toBeVisible();
  await expect(page.getByText(/נתונים זמניים/)).toBeVisible();
  expect(errors).toEqual([]);
});
