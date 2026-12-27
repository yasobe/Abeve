import { expect, test, type Page } from '@playwright/test';
import { expectAccessible } from '../accessibility';
import { button, openApp, openSettings, signIn } from './app';
import { asOwner, callApi, newEmail, sessionOf } from './local';

const kept = (page: Page) => page.evaluate(() => localStorage.getItem('kept-data'));

/** Creates items for a person, the last one is the newest. */
const addItems = (userId: string, count: number) =>
  asOwner(
    `insert into public.items (owner_id, title, created_at)
     select $1, 'Item ' || n, now() - make_interval(mins => $2 - n)
     from generate_series(1, $2::int) as n`,
    [userId, count],
  );

/** The session of this browser ended an hour ago, so the server has to renew it. */
const letSessionEnd = (page: Page) =>
  page.evaluate(() => {
    const key = Object.keys(localStorage).find((name) => name.endsWith('-auth-token')) ?? '';
    const session = JSON.parse(localStorage.getItem(key) ?? '{}') as { expires_at: number };
    localStorage.setItem(key, JSON.stringify({ ...session, expires_at: 1 }));
  });

test('the app opens with what was loaded, also when the server does not answer', async ({
  page,
}) => {
  await openApp(page);
  await signIn(page, newEmail(), 1);
  const { id } = await sessionOf(page);
  await addItems(id, 25);
  await page.reload();
  await expect(page.getByText('Item 25')).toBeVisible();
  await openSettings(page);
  await expect.poll(() => kept(page)).toContain('pushEnabled');

  await letSessionEnd(page);
  await page.route(/\/(rest|auth)\/v1\//, (route) => route.abort());
  await page.goto('/');
  await expect(page.getByText('Item 25')).toBeVisible();
  // The settings open with the choices, and nobody was signed out.
  await openSettings(page);
  expect(await kept(page)).toContain('Item 25');

  await asOwner(`insert into public.items (owner_id, title) values ($1, 'חדש מהשרת')`, [id]);
  await page.unroute(/\/(rest|auth)\/v1\//);
  await page.goto('/');
  await expect(page.getByText('חדש מהשרת')).toBeVisible();
});

test('nothing stays on the device after leaving, in every way', async ({ page }) => {
  // Three people, one after the other, on one device.
  test.slow();
  await openApp(page);
  const enter = async () => {
    await signIn(page, newEmail(), 1);
    const person = await sessionOf(page);
    await expect(page.getByText('אין עדיין פריטים.')).toBeVisible();
    await addItems(person.id, 2);
    await page.reload();
    await expect(page.getByText('Item 2')).toBeVisible();
    await expect.poll(() => kept(page)).toContain('Item 2');
    return person;
  };
  const isGone = async () => {
    await expect(page.getByLabel('כתובת מייל')).toBeVisible();
    await expect.poll(() => kept(page)).toBeNull();
    expect(await page.evaluate(() => JSON.stringify(localStorage))).not.toContain('Item 2');
  };

  await enter();
  await openSettings(page);
  await button(page, 'יציאה').click();
  await isGone();

  // Signed out from another device. This one finds out when it opens.
  const { token } = await enter();
  await callApi('/auth/v1/logout?scope=global', { method: 'POST', token });
  await page.reload();
  await isGone();

  await enter();
  await openSettings(page);
  await button(page, 'מחיקת החשבון').click();
  await button(page, 'כן, למחוק לתמיד').click();
  await isGone();
});

for (const language of ['עברית', 'English']) {
  test(`a long list has more, search, and says when it is full, ${language}`, async ({ page }) => {
    // Several states of one screen, each in two colors.
    test.slow();
    const isHebrew = language === 'עברית';
    const say = (hebrew: string, english: string) => (isHebrew ? hebrew : english);
    await openApp(page);
    await signIn(page, newEmail(), 1);
    const { id } = await sessionOf(page);
    if (!isHebrew) {
      await openSettings(page);
      await page.getByRole('radio', { name: language }).click();
      await page.getByRole('tab', { name: 'Items', exact: true }).click();
      // The browser goes back a moment after the press. A reload before that is cancelled.
      await expect(page).not.toHaveURL(/settings/);
    }
    await addItems(id, 25);
    await page.reload();

    const more = button(page, say('עוד', 'More'));
    await more.scrollIntoViewIfNeeded();
    await expect(more).toBeVisible();
    await expect(page.getByText('Item 5', { exact: true })).toHaveCount(0);
    await expectAccessible(page, { name: 'app-items-more' });
    // The next part does not arrive the first time.
    await page.route('**/rest/v1/rpc/list_items*', (route) => route.abort(), { times: 1 });
    await more.click();
    await expect(page.getByRole('alert')).toBeVisible();
    await expectAccessible(page, { name: 'app-items-more-failed' });
    await button(page, say('ניסיון נוסף', 'Try again')).click();
    await expect(more).toHaveCount(0);
    await expect(page.getByText('Item 1', { exact: true })).toHaveCount(1);

    const search = page.getByRole('searchbox');
    await search.fill('ITEM 2');
    await expect(page.getByText('Item 19', { exact: true })).toHaveCount(0);
    await expect(page.getByText('Item 25', { exact: true })).toBeVisible();
    await expectAccessible(page, { name: 'app-items-search' });
    await search.fill(say('אין כזה', 'No such thing'));
    await expect(
      page.getByText(say('לא נמצאו פריטים כאלה.', 'No items like this were found.')),
    ).toBeVisible();
    await expectAccessible(page, { name: 'app-items-not-found' });
    await search.fill('');

    const create = async (title: string) => {
      await button(page, say('פריט חדש', 'New item')).click();
      await page.getByLabel(say('שם', 'Name'), { exact: true }).fill(title);
      await button(page, say('שמירה', 'Save')).click();
    };
    // The answer waits, and the list already shows it. Then it fails, and the list says so.
    let answer: () => void = () => undefined;
    await page.route('**/rest/v1/items*', async (route) => {
      if (route.request().method() !== 'POST') return route.fallback();
      await new Promise<void>((resolve) => {
        answer = resolve;
      });
      return route.abort();
    });
    const title = say('עוד פריט', 'One more');
    await create(title);
    await expect(page.getByText(say('נשמר עכשיו', 'Saving now'))).toBeVisible();
    await expectAccessible(page, { name: 'app-items-saving' });
    answer();
    await expect(page.getByRole('alert')).toContainText(title);
    await expect(page.getByText(title, { exact: true })).toHaveCount(0);
    await expectAccessible(page, { name: 'app-items-not-saved' });
    await page.unroute('**/rest/v1/items*');
    await button(page, say('ניסיון נוסף', 'Try again')).click();
    await expect(page.getByRole('alert')).toHaveCount(0);
    await expect(page.getByText(title, { exact: true })).toHaveCount(1);

    await addItems(id, 1000 - 26);
    await create(say('אחד יותר מדי', 'One too many'));
    await expect(page.getByRole('alert')).toContainText(/1,?000/);
    await expect(button(page, say('ניסיון נוסף', 'Try again'))).toHaveCount(0);
    await expectAccessible(page, { name: 'app-items-full' });
  });
}
