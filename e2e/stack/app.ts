import { expect, type Page } from '@playwright/test';
import { codeFrom } from './local';

/** Steps in the app that several tests repeat. */

export const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });

/** The first visit of a new browser. */
export async function openApp(page: Page, path = '/') {
  await page.goto(path);
  await button(page, 'דילוג').click();
  await expect(page.getByLabel('כתובת מייל')).toBeVisible();
}

export async function signIn(
  page: Page,
  email: string,
  mailCount: number,
  title = 'פריטים',
  mailLocale: 'he' | 'en' = 'he',
) {
  await page.getByLabel('כתובת מייל').fill(email);
  await button(page, 'שליחת קוד').click();
  await page.getByLabel('הקוד', { exact: true }).fill(await codeFrom(email, mailCount, mailLocale));
  await button(page, 'כניסה').click();
  await expect(page.getByRole('heading', { name: title, exact: true })).toBeVisible();
}

export async function openSettings(page: Page) {
  await page.getByRole('tab', { name: 'הגדרות', exact: true }).click();
  await expect(page.getByRole('switch', { name: 'התראות בטלפון' })).toBeVisible();
}
