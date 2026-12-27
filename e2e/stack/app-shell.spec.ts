import { expect, test } from '@playwright/test';
import { button, openApp, openSettings, signIn } from './app';
import { asOwner, callApi, newEmail, sessionOf } from './local';

const settingsOf = (userId: string) =>
  asOwner(
    `select locale, push_enabled, email_enabled, raw_user_meta_data ->> 'locale' as sign_in_mail
     from public.user_settings join auth.users on id = user_id where user_id = $1`,
    [userId],
  );

test('a direct link to a closed screen leads to sign-in, and back to it', async ({ page }) => {
  const email = newEmail();
  await openApp(page, '/settings');
  expect(new URL(page.url()).pathname).toBe('/sign-in');
  await signIn(page, email, 1, 'הגדרות');
  expect(new URL(page.url()).pathname).toBe('/settings');

  // Now the session is on the device, and the link opens at once.
  await page.goto('/items/new');
  await expect(page.getByLabel('שם', { exact: true })).toBeVisible();
});

test('the address cannot send a person to another website', async ({ page }) => {
  await openApp(page, '/');
  await page.goto('/sign-in?next=https%3A%2F%2Fexample.com');
  await signIn(page, newEmail(), 1);
  expect(new URL(page.url()).pathname).toBe('/');
});

test('settings reach the account, and a new device takes its language', async ({
  page,
  browser,
  baseURL,
}) => {
  const email = newEmail();
  await openApp(page);
  await signIn(page, email, 1);
  const { id } = await sessionOf(page);
  await openSettings(page);
  await page.getByRole('switch', { name: 'עדכונים במייל' }).click();
  await expect(page.getByRole('switch', { name: 'עדכונים במייל' })).not.toBeChecked();
  await page.getByRole('radio', { name: 'English' }).click();
  await expect(page.getByRole('heading', { name: 'Settings' })).toBeVisible();
  await expect
    .poll(() => settingsOf(id))
    .toEqual([{ locale: 'en', push_enabled: true, email_enabled: false, sign_in_mail: 'en' }]);

  const context = await browser.newContext({ ...(baseURL !== undefined && { baseURL }) });
  const other = await context.newPage();
  await openApp(other);
  // The mail is already in English, although nobody chose a language on this device.
  await signIn(other, email, 2, 'Items', 'en');
  await expect(other.getByRole('tab', { name: 'Settings' })).toBeVisible();
  await expect(other.locator('html')).toHaveAttribute('dir', 'ltr');
  await context.close();
});

test('without internet nothing that was typed is lost, and it is saved once', async ({
  page,
  context,
}) => {
  await openApp(page);
  await signIn(page, newEmail(), 1);
  const { token } = await sessionOf(page);
  await button(page, 'פריט חדש').click();
  const name = page.getByLabel('שם', { exact: true });
  await name.fill('בלי אינטרנט');

  await context.setOffline(true);
  await button(page, 'שמירה').click();
  await expect(page.getByText(/זה עוד לא נשמר/)).toBeVisible();
  await expect(name).toHaveValue('בלי אינטרנט');
  await context.setOffline(false);
  await page.reload();
  await expect(name).toHaveValue('בלי אינטרנט');

  // The server saves it, and the answer is lost on the way.
  let lost = 0;
  const listAnswered = page.waitForResponse('**/rest/v1/rpc/list_items*');
  await page.route('**/rest/v1/items*', async (route) => {
    if (route.request().method() !== 'POST' || lost > 0) return route.fallback();
    lost += 1;
    // The list asks before the item is there, so only the person can find out by trying again.
    await listAnswered;
    await route.fetch();
    return route.abort();
  });
  await button(page, 'שמירה').click();
  // The list is already open, and says what happened.
  await expect(page.getByRole('heading', { name: 'פריטים' })).toBeVisible();
  await expect(page.getByText(/בלי אינטרנט.*לא נשמר/)).toBeVisible();
  await button(page, 'ניסיון נוסף').click();
  await expect(page.getByText(/לא נשמר/)).toHaveCount(0);
  await expect(page.getByText('בלי אינטרנט')).toHaveCount(1);
  expect(lost).toBe(1);
  expect((await callApi('/rest/v1/items?select=title', { token })).body).toEqual([
    { title: 'בלי אינטרנט' },
  ]);
});

test('a list that failed loads by itself when the internet comes back', async ({
  page,
  context,
}) => {
  await openApp(page);
  await signIn(page, newEmail(), 1);
  await expect(page.getByText('אין עדיין פריטים.')).toBeVisible();
  const { token } = await sessionOf(page);
  await callApi('/rest/v1/items', { method: 'POST', token, body: { title: 'הגיע אחר כך' } });
  await context.setOffline(true);
  await expect(page.getByText(/אין חיבור לאינטרנט/)).toBeVisible();
  await context.setOffline(false);
  await expect(page.getByText('הגיע אחר כך')).toBeVisible();
});

test('the decision about usage is kept with the account, and can be taken back', async ({
  page,
}) => {
  const outside: string[] = [];
  page.on('request', (request) => {
    if (!['localhost', '127.0.0.1'].includes(new URL(request.url()).hostname)) {
      outside.push(request.url());
    }
  });
  await openApp(page);
  await signIn(page, newEmail(), 1);
  const { id } = await sessionOf(page);
  const consent = page.getByRole('switch', { name: 'עזרה בשיפור האפליקציה' });
  const saved = () =>
    asOwner('select usage_consent from public.user_settings where user_id = $1', [id]);

  await openSettings(page);
  await expect(consent).not.toBeChecked();
  expect(await saved()).toEqual([{ usage_consent: false }]);
  await consent.click();
  await expect(consent).toBeChecked();
  // Shown at once, and saved a moment later.
  await expect.poll(saved).toEqual([{ usage_consent: true }]);
  await page.reload();
  await expect(consent).toBeChecked();
  await consent.click();
  await expect(consent).not.toBeChecked();
  await expect.poll(saved).toEqual([{ usage_consent: false }]);

  // A "no" without a connection, and the app is closed before it could be saved.
  await consent.click();
  await expect(consent).toBeChecked();
  await expect.poll(saved).toEqual([{ usage_consent: true }]);
  const device = () => page.evaluate(() => localStorage.getItem('usage-device'));
  await page.route('**/rest/v1/**', (route) => route.abort());
  await consent.click();
  await expect(page.getByRole('alert')).toBeVisible();
  await page.reload();
  await expect(page.getByRole('tab', { name: 'הגדרות', exact: true })).toBeVisible();
  expect(await saved()).toEqual([{ usage_consent: true }]);
  expect(await device()).toBeNull();
  await page.unroute('**/rest/v1/**');
  await page.reload();
  await expect.poll(saved).toEqual([{ usage_consent: false }]);
  expect(await device()).toBeNull();
  expect(outside).toEqual([]);
});
