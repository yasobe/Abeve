import { expect, test, type Page } from '@playwright/test';
import { expectAccessible } from './accessibility';

const DASHBOARD = [
  ['/dashboard', 'dashboard'],
  ['/dashboard/users', 'dashboard-users'],
  ['/dashboard/users/aaaaaaaa-0000-4000-8000-000000000001', 'dashboard-user'],
  ['/dashboard/switches', 'dashboard-switches'],
  ['/dashboard/log', 'dashboard-log'],
  ['/dashboard/jobs', 'dashboard-jobs'],
] as const;
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
/** The card that has this text. */
const card = (page: Page, text: string) => page.getByRole('listitem').filter({ hasText: text });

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
  await expectAccessible(page, { name: 'web-home' });
  await page.getByRole('button', { name: 'English' }).click();
  await expect(html).toHaveAttribute('dir', 'ltr');
  await expect(html).toHaveAttribute('lang', 'en');
  await expect(page).toHaveTitle('Product name to be decided');
  await expectAccessible(page, { name: 'web-home' });

  await page.getByRole('link', { name: 'To the dashboard' }).click();
  await expect(page.getByRole('heading', { name: 'Dashboard' })).toBeVisible();
  await expectAccessible(page);

  await page.goto('/nothing-here');
  await expect(page.getByRole('heading', { name: 'Page not found' })).toBeVisible();
  await expectAccessible(page, { name: 'web-not-found' });
  await page.getByRole('button', { name: 'עברית' }).click();
  await expect(page.getByRole('heading', { name: 'הדף לא נמצא' })).toBeVisible();
  await expect(html).toHaveAttribute('dir', 'rtl');
  await expectAccessible(page, { name: 'web-not-found' });
});

for (const locale of ['he', 'en'] as const) {
  test(`the documents are open to everyone and say that they are drafts, ${locale}`, async ({
    page,
    context,
    baseURL,
  }) => {
    await context.addCookies([{ name: 'locale', value: locale, url: baseURL ?? '' }]);
    const documents = [
      ['/privacy', 'web-privacy', 'מדיניות פרטיות', 'Privacy policy'],
      ['/terms', 'web-terms', 'תנאי שימוש', 'Terms of use'],
      ['/delete-account', 'web-deletion', 'מחיקת חשבון', 'Delete your account'],
    ] as const;
    await page.goto('/');
    for (const [path, name, hebrew, english] of documents) {
      const title = locale === 'he' ? hebrew : english;
      await page.getByRole('link', { name: title, exact: true }).click();
      await expect(page.getByRole('heading', { name: title, exact: true })).toBeVisible();
      expect(new URL(page.url()).pathname).toBe(path);
      await expect(page.getByRole('note')).toContainText(locale === 'he' ? 'טיוטה' : 'Draft');
      // A search must not show a text that no lawyer approved.
      await expect(page.locator('meta[name=robots]')).toHaveAttribute('content', /noindex/);
      await expectAccessible(page, { name });
    }
  });
}

test('a language that does not exist changes nothing', async ({ page, context, baseURL }) => {
  await context.addCookies([{ name: 'locale', value: '"><script>', url: baseURL ?? '' }]);
  await page.goto('/');
  await expect(page.locator('html')).toHaveAttribute('lang', 'he');
});

test('text can be twice as large without being cut', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 640 });
  for (const path of ['/', ...DASHBOARD.map(([address]) => address)]) {
    await page.goto(path);
    const before = await page.locator('h1').evaluate((h1) => getComputedStyle(h1).fontSize);
    await page.addStyleTag({ content: 'html { font-size: 200% }' });
    const after = await page.locator('h1').evaluate((h1) => getComputedStyle(h1).fontSize);
    expect(parseFloat(after)).toBe(parseFloat(before) * 2);
    const width = await page.evaluate(() => document.documentElement.scrollWidth);
    expect(width).toBeLessThanOrEqual(360);
  }
});

for (const locale of ['he', 'en'] as const) {
  test(`every page of the dashboard can be used by everyone, ${locale}`, async ({
    page,
    context,
    baseURL,
  }) => {
    test.slow();
    await context.addCookies([{ name: 'locale', value: locale, url: baseURL ?? '' }]);
    for (const [path, name] of DASHBOARD) {
      expect((await page.goto(path))?.status()).toBe(200);
      await expect(page.locator('html')).toHaveAttribute('lang', locale);
      await expectAccessible(page, { name, desktop: true });
    }

    // The question before a change, and an empty answer.
    await page.goto('/dashboard/switches');
    await card(page, 'send_usage_to_posthog').getByRole('button').first().click();
    await expect(page.getByRole('alertdialog')).toBeVisible();
    await expectAccessible(page, { name: 'dashboard-question', desktop: true });
    await page.goto('/dashboard/users?search=nobody-has-this');
    await expect(page.getByRole('listitem')).toHaveCount(0);
    await expectAccessible(page, { name: 'dashboard-users-empty', desktop: true });
  });
}

test('an admin finds a person, blocks and releases, and the log says so', async ({ page }) => {
  await page.goto('/dashboard');
  await page.getByRole('link', { name: 'משתמשים' }).click();
  await expect(page.getByRole('listitem')).toHaveCount(20);
  await page.getByRole('link', { name: 'הבא' }).click();
  await expect(page.getByRole('listitem')).toHaveCount(5);
  await page.getByLabel(/חיפוש לפי/).fill('person-7@');
  await button(page, 'חיפוש').click();
  await expect(page.getByRole('listitem')).toHaveCount(1);
  await page.getByRole('link', { name: 'person-7@example.com' }).click();
  await expect(page.getByRole('heading', { name: 'person-7@example.com' })).toBeVisible();

  // Nothing without a reason, and nothing after a cancel.
  await expect(button(page, 'חסימת החשבון')).toBeDisabled();
  await page.getByLabel('סיבה').selectOption({ label: 'הודעות זבל' });
  await button(page, 'חסימת החשבון').click();
  await button(page, 'ביטול').click();
  await expect(page.getByText('פעיל', { exact: true })).toBeVisible();
  await button(page, 'חסימת החשבון').click();
  await button(page, 'כן, לחסום').click();
  await expect(page.getByText('חסום', { exact: true })).toBeVisible();

  await expect(button(page, 'שחרור החשבון')).toBeDisabled();
  await page.getByLabel('סיבה').selectOption({ label: 'נחסם בטעות' });
  await button(page, 'שחרור החשבון').click();
  await button(page, 'כן, לשחרר').click();
  await expect(page.getByText('פעיל', { exact: true })).toBeVisible();

  await page.getByRole('link', { name: 'יומן פעולות' }).click();
  await page.getByLabel('סוג פעולה').selectOption({ label: 'שחרור חשבון' });
  await button(page, 'סינון').click();
  await expect(card(page, 'נחסם בטעות')).toHaveCount(1);
  // The sample line is from January 2026, so the date alone removes it.
  await page.getByLabel('סוג פעולה').selectOption({ label: 'חסימת חשבון' });
  await button(page, 'סינון').click();
  await expect(page.getByRole('listitem')).toHaveCount(2);
  await page.getByLabel('עד תאריך').fill('2026-01-31');
  await button(page, 'סינון').click();
  await expect(page.getByRole('listitem')).toHaveCount(1);
  // The only button is the filter: a line cannot be changed or removed.
  await expect(page.getByRole('main').getByRole('button')).toHaveCount(1);
});

test('a switch and a setting change only after a yes', async ({ page }) => {
  await page.goto('/dashboard/switches');
  const one = card(page, 'sample_switch');
  await expect(one.getByText('פועל', { exact: true })).toBeVisible();
  await button(page, 'כיבוי').click();
  await button(page, 'ביטול').filter({ visible: true }).click();
  await expect(one.getByText('פועל', { exact: true })).toBeVisible();
  await button(page, 'כיבוי').click();
  await button(page, 'כן, לשנות').filter({ visible: true }).click();
  await expect(one.getByText('כבוי', { exact: true })).toBeVisible();

  const limit = card(page, 'sample_limit');
  const value = limit.getByRole('textbox');
  const save = limit.getByRole('button', { name: 'שינוי הערך' });
  await expect(save).toBeDisabled();
  await value.fill('words');
  await expect(limit.getByRole('alert')).toBeVisible();
  await expect(save).toBeDisabled();
  await value.fill('25');
  await save.click();
  await button(page, 'כן, לשנות').filter({ visible: true }).click();
  await expect(save).toBeDisabled();
  await page.reload();
  await expect(value).toHaveValue('25');
  await page.goto('/dashboard/log?kind=setting_changed');
  await expect(page.getByRole('listitem').first()).toContainText(/10.*25/);
});

test('a job that stopped is tried again once', async ({ page }) => {
  await page.goto('/dashboard/jobs?status=dead');
  const job = card(page, 'push.send');
  await expect(job).toContainText('HTTP 500');
  await job.getByRole('button', { name: 'ניסיון חוזר' }).click();
  await button(page, 'כן, לנסות שוב').click();
  await expect(job).toHaveCount(0);
  await page.goto('/dashboard/jobs');
  await expect(card(page, 'push.send')).toContainText('ממתינה');
  await expect(card(page, 'push.send').getByRole('button')).toHaveCount(0);
});
