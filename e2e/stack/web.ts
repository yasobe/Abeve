import { createHmac } from 'node:crypto';
import { expect, type Page } from '@playwright/test';
import { asOwner, codeFrom, newEmail } from './local';

/** Steps on the website that several tests repeat. */

/** What an authenticator app shows for this key right now. */
export function authenticatorCode(key: string): string {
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

export async function signIn(page: Page, email: string, mailCount: number) {
  await page.goto('/sign-in');
  await page.getByLabel('כתובת מייל').fill(email);
  await page.getByRole('button', { name: 'שליחת קוד' }).click();
  await page.getByLabel('הקוד מהמייל').fill(await codeFrom(email, mailCount));
  await page.getByRole('button', { name: 'כניסה' }).click();
  await expect(page.getByRole('heading', { name: 'אימות דו-שלבי' })).toBeVisible();
}

/** A new admin with two steps, already signed in. */
export async function signInAsAdmin(page: Page): Promise<{ email: string; key: string }> {
  const email = newEmail();
  await signIn(page, email, 1);
  await page.getByRole('button', { name: 'הוספת אימות דו-שלבי' }).click();
  // The policy of the page has to allow the picture for the authenticator app.
  await expect(page.getByRole('img')).not.toHaveJSProperty('naturalWidth', 0);
  const key = await page.locator('code').innerText();
  await page.getByLabel('הקוד מאפליקציית האימות').fill(authenticatorCode(key));
  await page.getByRole('button', { name: 'אישור' }).click();
  await expect(page.getByText('האימות הדו-שלבי פעיל')).toBeVisible();
  await asOwner('select private.grant_admin($1)', [email]);
  return { email, key };
}
