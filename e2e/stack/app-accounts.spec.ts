import { readFile } from 'node:fs/promises';
import { expect, test } from '@playwright/test';
import { button, openApp, openSettings, signIn } from './app';
import { asOwner, callApi, codeFrom, newEmail, sessionOf, signInByApi } from './local';

/** The sign-in server keeps its own log, with addresses. */
const signInLog = (email: string) =>
  asOwner('select payload from auth.audit_log_entries where strpos(payload::text, $1) > 0', [
    email,
  ]);

test('sign up, stay signed in, sign out, sign in again, export, delete', async ({ page }) => {
  const email = newEmail();

  await openApp(page);
  await signIn(page, email, 1);
  await expect(page.getByText('אין עדיין פריטים.')).toBeVisible();

  const { id, token } = await sessionOf(page);
  const title = 'Item שנשמר';
  await callApi('/rest/v1/items', { method: 'POST', token, body: { title } });

  await page.reload();
  await expect(page.getByText(title)).toBeVisible();

  await openSettings(page);
  await button(page, 'יציאה').click();
  await expect(page.getByLabel('כתובת מייל')).toBeVisible();
  await page.reload();
  await expect(page.getByLabel('כתובת מייל')).toBeVisible();
  expect((await callApi('/rest/v1/items', { token })).body).toEqual([]);

  await signIn(page, email, 2);
  await expect(page.getByText(title)).toBeVisible();
  const again = await sessionOf(page);
  expect(again.id).toBe(id);

  await openSettings(page);
  const downloading = page.waitForEvent('download');
  await button(page, 'הורדת המידע שלי').click();
  const text = await readFile(await (await downloading).path(), 'utf8');
  expect(JSON.parse(text)).toMatchObject({
    account: { id, email },
    items: [{ title }],
    user_settings: [{ locale: 'he' }],
    sessions: [{ user_agent: expect.stringContaining('Mozilla') as unknown }],
  });
  expect(await signInLog(email)).not.toEqual([]);

  await button(page, 'מחיקת החשבון').click();
  await button(page, 'כן, למחוק לתמיד').click();
  await expect(page.getByLabel('כתובת מייל')).toBeVisible();
  expect(await asOwner('select 1 from auth.users where id = $1', [id])).toEqual([]);
  expect(await asOwner('select 1 from public.items where owner_id = $1', [id])).toEqual([]);
  expect(await signInLog(email)).toEqual([]);
  // The old token has not expired yet, and still opens nothing.
  expect((await callApi('/rest/v1/items', { token: again.token })).body).toEqual([]);
  const write = { method: 'POST', token: again.token, body: { title: 'x' } };
  expect((await callApi('/rest/v1/items', write)).status).toBe(403);
});

test('signing out everywhere closes the other device at once', async ({
  page,
  browser,
  baseURL,
}) => {
  const email = newEmail();
  await openApp(page);
  await signIn(page, email, 1);
  const here = await sessionOf(page);
  await callApi('/rest/v1/items', { method: 'POST', token: here.token, body: { title: 'סודי' } });

  const context = await browser.newContext({ ...(baseURL !== undefined && { baseURL }) });
  const other = await context.newPage();
  await openApp(other);
  await signIn(other, email, 2);
  await expect(other.getByText('סודי')).toBeVisible();
  const { token } = await sessionOf(other);
  // Something that was typed there and not saved. Someone else may use that browser next.
  const drafts = () =>
    other.evaluate(() => Object.keys(localStorage).filter((key) => key.startsWith('draft-item')));
  await button(other, 'פריט חדש').click();
  await other.getByLabel('שם', { exact: true }).fill('לא נשמר');
  await expect.poll(drafts).toHaveLength(1);

  await openSettings(page);
  await button(page, 'יציאה מכל המכשירים').click();
  await expect(page.getByLabel('כתובת מייל')).toBeVisible();

  expect((await callApi('/rest/v1/items', { token })).body).toEqual([]);
  expect((await callApi('/rest/v1/rpc/export_my_data', { method: 'POST', token })).status).not.toBe(
    200,
  );
  await other.reload();
  await expect(other.getByLabel('כתובת מייל')).toBeVisible();
  expect(await drafts()).toEqual([]);
  await context.close();
});

test('a person who was already registered with sample data can sign in', async ({ page }) => {
  await openApp(page);
  // The sample user may have received codes in earlier runs.
  await page.getByLabel('כתובת מייל').fill('user-a@example.com');
  await button(page, 'שליחת קוד').click();
  await expect(page.getByLabel('הקוד', { exact: true })).toBeVisible();
});

test('one user cannot reach the data of another through the API', async () => {
  const [alice, bob] = [await signInByApi(), await signInByApi()];
  await callApi('/rest/v1/items', { method: 'POST', token: bob.token, body: { title: 'של ב' } });
  await callApi('/rest/v1/devices', {
    method: 'POST',
    token: bob.token,
    body: { installation_id: crypto.randomUUID(), platform: 'web' },
  });

  const tables = {
    items: 'owner_id',
    devices: 'user_id',
    profiles: 'user_id',
    user_settings: 'user_id',
  };
  const changes = {
    items: { title: 'x' },
    devices: { name: 'x' },
    profiles: { display_name: 'x' },
    user_settings: { locale: 'en' },
  };
  for (const [table, owner] of Object.entries(tables)) {
    const path = `/rest/v1/${table}?${owner}=eq.${bob.id}`;
    const before = await callApi(path, { token: bob.token });
    expect(before.body, table).toHaveLength(1);
    expect((await callApi(path, { token: alice.token })).body, table).toEqual([]);
    expect((await callApi(path)).status, `${table}, visitor`).toBe(401);
    const change = {
      method: 'PATCH',
      token: alice.token,
      body: changes[table as keyof typeof changes],
    };
    expect((await callApi(path, change)).body, table).toEqual([]);
    const { body } = await callApi(path, { method: 'DELETE', token: alice.token });
    expect(Array.isArray(body) ? body : [], table).toEqual([]);
    expect(await callApi(path, { token: bob.token }), table).toEqual(before);
  }
});

test('a password that someone planted does not open the account', async () => {
  const email = newEmail();
  const password = crypto.randomUUID();
  await callApi('/auth/v1/signup', { method: 'POST', body: { email, password } });
  // The owner of the mailbox confirms the address, and thinks this is their first visit.
  const verify = { email, token: await codeFrom(email), type: 'email' };
  const owner = await callApi('/auth/v1/verify', { method: 'POST', body: verify });
  expect(owner.status).toBe(200);

  const signInWithPassword = () =>
    callApi('/auth/v1/token?grant_type=password', { method: 'POST', body: { email, password } });
  expect((await signInWithPassword()).status).toBe(400);
  // Someone who holds an open phone cannot leave a password behind either.
  const { access_token: token } = owner.body as { access_token: string };
  await callApi('/auth/v1/user', { method: 'PUT', token, body: { password } });
  expect((await signInWithPassword()).status).toBe(400);
});

test('Google and Apple are off in the app and on the server', async ({ page }) => {
  await openApp(page);
  await expect(page.getByLabel('כתובת מייל')).toBeVisible();
  await expect(page.getByText(/Google|Apple/)).toHaveCount(0);
  for (const provider of ['google', 'apple']) {
    const { status, body } = await callApi(`/auth/v1/authorize?provider=${provider}`);
    expect(status).toBe(400);
    expect(JSON.stringify(body)).toContain('provider is not enabled');
  }
});
