import { expect, test, type Page } from '@playwright/test';
import { expectAccessible } from '../accessibility';
import { watchBlocked } from '../policy';
import { asOwner, callApi, codeFrom, newEmail, signInByApi } from './local';
import { authenticatorCode, signIn, signInAsAdmin } from './web';

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
const card = (page: Page, text: string) => page.getByRole('listitem').filter({ hasText: text });
const logOf = (action: string, target: string) =>
  asOwner('select action, details from public.audit_log where action = $1 and target_id = $2', [
    action,
    target,
  ]);

const SETTING = 'e2e_setting';
const SWITCH = 'send_usage_to_posthog';
const JOB = '50000000-0000-4000-8000-000000000001';

const ALLOW_JOBS = 'grant execute on function public.admin_list_jobs to authenticated';

async function removeTestRows() {
  await asOwner(ALLOW_JOBS);
  await asOwner('delete from public.app_settings where key = $1', [SETTING]);
  await asOwner('delete from private.jobs where id = $1', [JOB]);
  await asOwner('update public.feature_flags set enabled = false where key = $1', [SWITCH]);
  // The database tests count the lines of the log, and run on this database too.
  await asOwner('delete from public.audit_log where target_id = any ($1)', [
    [SETTING, SWITCH, JOB],
  ]);
}
test.beforeEach(async () => {
  await removeTestRows();
  await asOwner('insert into public.app_settings (key, value, is_public) values ($1, $2, true)', [
    SETTING,
    '10',
  ]);
  await asOwner(
    `insert into private.jobs (id, kind, payload, idempotency_key, status, attempts, last_error, finished_at)
     values ($1, 'test.again', '{}', 'e2e-dashboard', 'dead', 5, 'HTTP 500', now())`,
    [JOB],
  );
});
test.afterEach(removeTestRows);

test('an admin does everything, and the same requests are refused to everyone else', async ({
  page,
  browser,
  baseURL,
}) => {
  test.slow();
  const person = newEmail();
  const { id, token } = await signInByApi(person);
  await callApi('/rest/v1/items', { method: 'POST', token, body: { title: 'סודי' } });
  const { email, key } = await signInAsAdmin(page);
  expect(key).not.toBe('');

  // Every action, as the browser of the admin sends it.
  const actions: { url: string; headers: Record<string, string>; body: string }[] = [];
  page.on('request', (request) => {
    const headers = request.headers();
    const action = headers['next-action'];
    if (action === undefined || !request.url().includes('/dashboard')) return;
    actions.push({
      url: request.url(),
      headers: { 'next-action': action, 'content-type': headers['content-type'] ?? '' },
      body: request.postData() ?? '',
    });
  });

  // Block.
  await page.goto('/dashboard/users');
  await page.getByLabel(/חיפוש לפי/).fill(person);
  await button(page, 'חיפוש').click();
  await expect(page.getByRole('listitem')).toHaveCount(1);
  await page.getByRole('link', { name: person }).click();
  await expect(page.getByRole('heading', { name: person })).toBeVisible();
  // What a person made is not shown to an admin here.
  await expect(page.getByText('סודי')).toHaveCount(0);
  await page.getByLabel('סיבה').selectOption({ label: 'חשש לפריצה' });
  await button(page, 'חסימת החשבון').click();
  await button(page, 'כן, לחסום').click();
  await expect(page.getByText('חסום', { exact: true })).toBeVisible();
  expect(await logOf('user.block', id)).toEqual([
    { action: 'user.block', details: { reason: 'security' } },
  ]);
  // The token that was already given has not expired, and still opens nothing.
  expect((await callApi('/rest/v1/items', { token })).body).toEqual([]);

  // A switch and a setting.
  await page.goto('/dashboard/switches');
  await card(page, SWITCH).getByRole('button', { name: 'הפעלה', exact: true }).click();
  await button(page, 'כן, לשנות').filter({ visible: true }).click();
  await expect(card(page, SWITCH).getByText('פועל', { exact: true })).toBeVisible();
  await card(page, SETTING).getByRole('textbox').fill('20');
  await card(page, SETTING).getByRole('button', { name: 'שינוי הערך' }).click();
  await button(page, 'כן, לשנות').filter({ visible: true }).click();
  await expect
    .poll(() => asOwner('select value from public.app_settings where key = $1', [SETTING]))
    .toEqual([{ value: 20 }]);

  // A job.
  await page.goto('/dashboard/jobs?status=dead');
  const job = card(page, 'test.again');
  await job.getByRole('button', { name: 'ניסיון חוזר' }).click();
  await button(page, 'כן, לנסות שוב').filter({ visible: true }).click();
  await expect(job).toHaveCount(0);

  await page.goto('/dashboard/log?kind=setting_changed');
  await expect(card(page, SETTING).first()).toContainText(/10.*20/);
  await expect(card(page, SETTING).first()).toContainText(email);

  // The same four requests, from everyone else.
  expect(new Set(actions.map(({ headers }) => headers['next-action'])).size).toBe(4);
  const state = () =>
    Promise.all([
      asOwner('select count(*) from public.audit_log'),
      asOwner('select banned_until from auth.users where id = $1', [id]),
      asOwner('select key, enabled from public.feature_flags order by key'),
      asOwner('select key, value from public.app_settings order by key'),
    ]);
  const guest = await browser.newContext({ ...(baseURL !== undefined && { baseURL }) });
  const user = await browser.newContext({ ...(baseURL !== undefined && { baseURL }) });
  await signIn(await user.newPage(), newEmail(), 1);
  const oneStep = await browser.newContext({ ...(baseURL !== undefined && { baseURL }) });
  // The same admin, on another device, without the second step.
  await signIn(await oneStep.newPage(), email, 2);
  // Back to the start, so an action that worked by mistake would change something.
  await asOwner('update auth.users set banned_until = null where id = $1', [id]);
  await asOwner(`update private.jobs set status = 'dead' where id = $1`, [JOB]);
  const before = await state();
  const projectPaths = [
    ...['', '/stages', '/tasks', '/control'].map((path) => `/project${path}`),
    ...['', '/app', '/01', '/map', '/glossary', '/practice'].map((path) => `/learn${path}`),
  ];
  const paths = [
    ...['', '/users', `/users/${id}`, '/switches', '/log', '/jobs'].map(
      (path) => `/dashboard${path}`,
    ),
    ...projectPaths,
  ];
  // An admin with two steps reads the project site.
  for (const path of projectPaths) {
    expect((await page.request.get(path)).status(), path).toBe(200);
  }
  for (const context of [guest, user, oneStep]) {
    for (const path of paths) {
      const answer = await context.request.get(path);
      expect(answer.status(), path).toBe(404);
      expect(await answer.text()).not.toMatch(/דשבורד|מצב הפרויקט|שיעורים/);
      // What the site asks for when a link is pressed.
      const data = await context.request.get(path, { headers: { RSC: '1' } });
      expect(await data.text(), path).not.toMatch(/דשבורד|מצב הפרויקט|שיעורים|להחליט מה המוצר/);
    }
    for (const { url, headers, body } of actions) {
      const answer = await context.request.post(url, {
        headers: { ...headers, origin: baseURL ?? '' },
        data: body,
      });
      expect(answer.status(), url).toBe(404);
    }
    await context.close();
  }
  expect(await state()).toEqual(before);
  expect(await asOwner('select status from private.jobs where id = $1', [JOB])).toEqual([
    { status: 'dead' },
  ]);
});

for (const locale of ['he', 'en'] as const) {
  test(`sign-in and two steps can be used by everyone, ${locale}`, async ({
    page,
    context,
    baseURL,
  }) => {
    test.slow();
    const blockedByPolicy = await watchBlocked(page);
    const say = (hebrew: string, english: string) => (locale === 'he' ? hebrew : english);
    await context.addCookies([{ name: 'locale', value: locale, url: baseURL ?? '' }]);
    const email = newEmail();
    // Created first, because a second code to the same address has to wait. Their mail is in Hebrew.
    const blocked = newEmail();
    await signInByApi(blocked);
    const askForCode = async (count: number, address = email, mailLocale: 'he' | 'en' = locale) => {
      await page.goto('/sign-in');
      await page.getByLabel(say('כתובת מייל', 'Email address')).fill(address);
      await button(page, say('שליחת קוד', 'Send code')).click();
      const field = page.getByLabel(say('הקוד מהמייל', 'The code from your email'));
      await expect(field).toBeVisible();
      return { field, code: await codeFrom(address, count, mailLocale) };
    };

    await page.goto('/sign-in');
    await expect(page.locator('html')).toHaveAttribute('lang', locale);
    await expectAccessible(page, { name: 'web-sign-in' });
    const { field, code } = await askForCode(1);
    await expectAccessible(page, { name: 'web-sign-in-code' });
    await field.fill(code);
    await button(page, say('כניסה', 'Sign in')).click();

    await expect(
      button(page, say('הוספת אימות דו-שלבי', 'Add two-step verification')),
    ).toBeVisible();
    await expectAccessible(page, { name: 'web-two-step' });
    await button(page, say('הוספת אימות דו-שלבי', 'Add two-step verification')).click();
    const secret = page.locator('code');
    await expect(secret).toBeVisible();
    await expectAccessible(page, {
      name: 'web-two-step-add',
      hide: [secret, page.getByRole('img')],
    });

    const key = await secret.innerText();
    await page
      .getByLabel(say('הקוד מאפליקציית האימות', 'The code from the authenticator app'))
      .fill(authenticatorCode(key));
    await button(page, say('אישור', 'Confirm')).click();
    await expect(
      page.getByRole('link', { name: say('לדשבורד', 'To the dashboard') }),
    ).toBeVisible();
    await expectAccessible(page, { name: 'web-two-step-active' });

    // A page of the dashboard that fails, and works again.
    await asOwner('select private.grant_admin($1)', [email]);
    await asOwner('revoke execute on function public.admin_list_jobs from authenticated');
    await page.goto('/dashboard/jobs');
    await expect(page.getByRole('alert').filter({ visible: true }).first()).toBeVisible();
    await expectAccessible(page, { name: 'dashboard-error', desktop: true });
    await asOwner(ALLOW_JOBS);
    await button(page, say('ניסיון נוסף', 'Try again')).click();
    await expect(page.getByLabel(say('מצב', 'Status'))).toBeVisible();

    // On the next visit the second step is asked for.
    await context.clearCookies({ name: /^sb-/ });
    const second = await askForCode(2);
    await second.field.fill(second.code);
    await button(page, say('כניסה', 'Sign in')).click();
    await expect(
      page.getByLabel(say('הקוד מאפליקציית האימות', 'The code from the authenticator app')),
    ).toBeVisible();
    await expectAccessible(page, { name: 'web-two-step-code' });

    // Someone who was blocked is told so, and only after they proved that the mailbox is theirs.
    await asOwner(
      `update auth.users set banned_until = now() + interval '1 day' where email = $1`,
      [blocked],
    );
    await context.clearCookies({ name: /^sb-/ });
    const again = await askForCode(2, blocked, 'he');
    await again.field.fill(again.code);
    await button(page, say('כניסה', 'Sign in')).click();
    await expect(page.getByRole('alert').filter({ hasText: say('חסום', 'blocked') })).toBeVisible();
    await expectAccessible(page, { name: 'web-blocked' });
    expect(blockedByPolicy).toEqual([]);
  });
}
