import { createHmac } from 'node:crypto';
import { expect, test, type Page } from '@playwright/test';
import { asOwner, codeFrom, newEmail } from './local';

/** What an authenticator app shows for this key right now. */
function authenticatorCode(key: string): string {
  const bits = Array.from(key, (letter) =>
    'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'.indexOf(letter).toString(2).padStart(5, '0'),
  ).join('');
  const bytes = (bits.match(/.{8}/g) ?? []).map((byte) => parseInt(byte, 2));
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(Math.floor(Date.now() / 30_000)));
  const hash = createHmac('sha1', Buffer.from(bytes)).update(counter).digest();
  const offset = (hash.at(-1) ?? 0) & 15;
  return String((hash.readUInt32BE(offset) & 0x7fffffff) % 1_000_000).padStart(6, '0');
}

async function signIn(page: Page, email: string, mailCount: number) {
  await page.goto('/sign-in');
  await page.getByLabel('כתובת מייל').fill(email);
  await page.getByRole('button', { name: 'שליחת קוד' }).click();
  await page.getByLabel('הקוד מהמייל').fill(await codeFrom(email, mailCount));
  await page.getByRole('button', { name: 'כניסה' }).click();
  await expect(page.getByRole('heading', { name: 'אימות דו-שלבי' })).toBeVisible();
}
const dashboardStatus = async (page: Page) => (await page.goto('/dashboard'))?.status();

test('only an admin with a second step reaches the dashboard', async ({ page, context }) => {
  const email = newEmail();
  const grant = () => asOwner('select private.grant_admin($1)', [email]);

  expect(await dashboardStatus(page)).toBe(404);
  await signIn(page, email, 1);
  expect(await dashboardStatus(page)).toBe(404);
  await expect(grant()).rejects.toThrow('no second step');

  await page.goto('/two-step');
  await page.getByRole('button', { name: 'הוספת אימות דו-שלבי' }).click();
  const key = await page.locator('code').innerText();
  await page.getByLabel('הקוד מאפליקציית האימות').fill('000000');
  await page.getByRole('button', { name: 'אישור' }).click();
  await expect(page.getByRole('alert').filter({ hasText: 'הקוד לא נכון' })).toBeVisible();
  await page.getByLabel('הקוד מאפליקציית האימות').fill(authenticatorCode(key));
  await page.getByRole('button', { name: 'אישור' }).click();
  await expect(page.getByText('האימות הדו-שלבי פעיל')).toBeVisible();

  // Two steps, but no role.
  expect(await dashboardStatus(page)).toBe(404);
  await grant();
  expect(await dashboardStatus(page)).toBe(200);
  await expect(page.getByRole('heading', { name: 'דשבורד' })).toBeVisible();

  const cookies = (await context.cookies()).filter(({ name }) => name.startsWith('sb-'));
  expect(cookies.length).toBeGreaterThan(0);
  expect(cookies.every(({ httpOnly }) => httpOnly)).toBe(true);

  await page.goto('/two-step');
  await page.getByRole('button', { name: 'יציאה' }).click();
  await expect(page.getByRole('heading', { name: 'שם המוצר ייקבע בהמשך' })).toBeVisible();
  expect(await dashboardStatus(page)).toBe(404);

  // The role is there, but the mailbox alone is not enough.
  await signIn(page, email, 2);
  expect(await dashboardStatus(page)).toBe(404);
  await page.goto('/two-step');
  await expect(page.getByRole('button', { name: 'הוספת אימות דו-שלבי' })).toHaveCount(0);
  await page.getByLabel('הקוד מאפליקציית האימות').fill(authenticatorCode(key));
  await page.getByRole('button', { name: 'אישור' }).click();
  await expect(page.getByText('האימות הדו-שלבי פעיל')).toBeVisible();
  expect(await dashboardStatus(page)).toBe(200);

  await asOwner('select private.revoke_admin($1)', [email]);
  expect(await dashboardStatus(page)).toBe(404);
});
