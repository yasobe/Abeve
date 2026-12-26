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

test('a person signs out, signs in with a code, and deletes the account', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'החשבון שלי' }).click();
  await expect(page.getByText('sample@example.com')).toBeVisible();
  await page.getByRole('button', { name: 'יציאה', exact: true }).click();

  await page.getByLabel('כתובת מייל').fill('someone@example.com');
  await page.getByRole('button', { name: 'שליחת קוד' }).click();
  // LOCAL SUBSTITUTE: without a server no mail is sent, and the screen shows the code.
  await expect(page.getByText(/אין עדיין שרת/)).toContainText('12345678');
  await page.getByLabel('הקוד', { exact: true }).fill('12345678');
  await page.getByRole('button', { name: 'כניסה', exact: true }).click();
  await expect(page.getByText('Item ראשון')).toBeVisible();

  await page.getByRole('button', { name: 'החשבון שלי' }).click();
  await expect(page.getByText('someone@example.com')).toBeVisible();
  await page.getByRole('button', { name: 'מחיקת החשבון' }).click();
  await page.getByRole('button', { name: 'כן, למחוק לתמיד' }).click();
  await expect(page.getByLabel('כתובת מייל')).toBeVisible();
});
