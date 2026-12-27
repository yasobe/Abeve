import { expect, test, type Page } from '@playwright/test';
import { expectAccessible } from './accessibility';

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
const tab = (page: Page, name: string) => page.getByRole('tab', { name, exact: true });
const title = (page: Page, name: string) => page.getByRole('heading', { name, exact: true });

async function openAndSkip(page: Page) {
  await page.goto('/');
  await button(page, 'דילוג').click();
  await expect(title(page, 'פריטים')).toBeVisible();
}

test('first visit: skip the introduction, change the language, and sign out', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  const html = page.locator('html');

  await page.goto('/');
  await expect(html).toHaveAttribute('dir', 'rtl');
  await expect(title(page, 'ברוכים הבאים')).toBeVisible();
  await expect(page.getByText(/טקסט זמני/)).toBeVisible();
  await button(page, 'דילוג').click();
  await expect(page.getByText('פריט ראשון')).toBeVisible();
  await expect(page.getByText(/נתונים זמניים/)).toBeVisible();

  // Hebrew: the first tab is on the right.
  const xOf = async (name: string) => (await tab(page, name).boundingBox())?.x ?? 0;
  expect(await xOf('פריטים')).toBeGreaterThan(await xOf('הגדרות'));
  await tab(page, 'הגדרות').click();
  // The navigation stays on the display also when the screen is long.
  await expect(button(page, 'מחיקת החשבון')).not.toBeInViewport();
  await expect(tab(page, 'הגדרות')).toBeInViewport({ ratio: 1 });
  await page.getByRole('radio', { name: 'English' }).click();
  await expect(title(page, 'Settings')).toBeVisible();
  await expect(html).toHaveAttribute('dir', 'ltr');
  await expect(html).toHaveAttribute('lang', 'en');
  await expect(page).toHaveTitle('Settings');
  expect(await xOf('Items')).toBeLessThan(await xOf('Settings'));

  // The introduction does not come back, and the language stays.
  await page.goto('/');
  await expect(title(page, 'Items')).toBeVisible();
  await expect(html).toHaveAttribute('dir', 'ltr');
  await tab(page, 'Settings').click();
  await button(page, 'Sign out').click();
  await expect(page.getByLabel('Email address')).toBeVisible();
  await expect(tab(page, 'Items')).toHaveCount(0);
  expect(new URL(page.url()).pathname).toBe('/sign-in');
  expect(errors).toEqual([]);
});

test('a person signs out, signs in with a code, and deletes the account', async ({ page }) => {
  await openAndSkip(page);
  await tab(page, 'הגדרות').click();
  await expect(page.getByText('sample@example.com')).toBeVisible();
  await button(page, 'יציאה').click();

  await page.getByLabel('כתובת מייל').fill('someone@example.com');
  await button(page, 'שליחת קוד').click();
  // LOCAL SUBSTITUTE: without a server no mail is sent, and the screen shows the code.
  await expect(page.getByText(/אין עדיין שרת/)).toContainText('12345678');
  await page.getByLabel('הקוד', { exact: true }).fill('12345678');
  await button(page, 'כניסה').click();
  await expect(page.getByText('פריט ראשון')).toBeVisible();

  await tab(page, 'הגדרות').click();
  await expect(page.getByText('someone@example.com')).toBeVisible();
  await button(page, 'מחיקת החשבון').click();
  await button(page, 'כן, למחוק לתמיד').click();
  await expect(page.getByLabel('כתובת מייל')).toBeVisible();
});

test('the display can be dark on a light computer, and stays that way', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light' });
  await openAndSkip(page);
  await expect(page.locator('body')).toHaveCSS('background-color', 'rgb(255, 255, 255)');
  await tab(page, 'הגדרות').click();
  await page.getByRole('radio', { name: 'כהה' }).click();
  await expect(page.locator('body')).toHaveCSS('background-color', 'rgb(15, 23, 20)');
  await page.reload();
  await expect(page.getByRole('radio', { name: 'כהה' })).toBeChecked();
  await expect(page.locator('body')).toHaveCSS('background-color', 'rgb(15, 23, 20)');
});

test('without internet the app says so, and keeps what was typed', async ({ page, context }) => {
  await openAndSkip(page);
  await button(page, 'פריט חדש').click();
  await expect(page.getByLabel('שם', { exact: true })).toBeVisible();
  await context.setOffline(true);
  await expect(page.getByText(/אין חיבור לאינטרנט/)).toBeVisible();
  await page.getByLabel('שם', { exact: true }).fill('עוד לא גמרתי');
  await context.setOffline(false);
  await expect(page.getByText(/אין חיבור לאינטרנט/)).toHaveCount(0);

  await page.reload();
  await expect(page.getByLabel('שם', { exact: true })).toHaveValue('עוד לא גמרתי');
  await button(page, 'שמירה').click();
  await expect(title(page, 'פריטים')).toBeVisible();
  await expect(page.getByText('עוד לא גמרתי')).toBeVisible();
  await button(page, 'פריט חדש').click();
  await expect(page.getByLabel('שם', { exact: true })).toHaveValue('');
});

test('usage is measured only after a yes, and a no takes it back', async ({ page }) => {
  const shown: string[] = [];
  const outside: string[] = [];
  // LOCAL SUBSTITUTE: without a service the app only shows what it would send.
  page.on('console', (message) => {
    if (message.text().startsWith('LOCAL SUBSTITUTE for posthog')) shown.push(message.text());
  });
  page.on('request', (request) => {
    if (new URL(request.url()).hostname !== 'localhost') outside.push(request.url());
  });
  const device = () => page.evaluate(() => localStorage.getItem('usage-device'));
  const consent = page.getByRole('switch', { name: 'עזרה בשיפור האפליקציה' });

  await openAndSkip(page);
  await tab(page, 'הגדרות').click();
  await expect(consent).not.toBeChecked();
  await tab(page, 'פריטים').click();
  await expect(title(page, 'פריטים')).toBeVisible();
  expect([shown, await device()]).toEqual([[], null]);

  await tab(page, 'הגדרות').click();
  await consent.click();
  await expect(consent).toBeChecked();
  await tab(page, 'פריטים').click();
  await expect.poll(() => shown.length).toBe(1);
  expect(shown[0]).toContain('"screen":"/"');
  expect(await device()).not.toBeNull();

  await tab(page, 'הגדרות').click();
  await consent.click();
  await expect(consent).not.toBeChecked();
  await expect.poll(device).toBeNull();
  const before = shown.length;
  await tab(page, 'פריטים').click();
  await expect(title(page, 'פריטים')).toBeVisible();
  expect(shown).toHaveLength(before);
  expect(outside).toEqual([]);
});

for (const language of ['עברית', 'English']) {
  test(`every screen can be used by everyone, ${language}`, async ({ page }) => {
    // Many screens, each in two colors.
    test.slow();
    const isHebrew = language === 'עברית';
    const say = (hebrew: string, english: string) => (isHebrew ? hebrew : english);
    await page.goto('/');
    if (!isHebrew) await button(page, language).click();
    await expect(title(page, say('ברוכים הבאים', 'Welcome'))).toBeVisible();
    await expectAccessible(page, { name: 'app-welcome' });
    await button(page, say('הבא', 'Next')).click();
    await expect(title(page, say('איך זה עובד', 'How it works'))).toBeVisible();
    await expectAccessible(page, { name: 'app-welcome-2' });
    await button(page, say('הבא', 'Next')).click();
    await expect(title(page, say('אפשר להתחיל', 'Ready to start'))).toBeVisible();
    await expectAccessible(page, { name: 'app-welcome-3' });
    await button(page, say('התחלה', 'Start')).click();
    await expect(page.getByText('פריט ראשון')).toBeVisible();
    await expectAccessible(page, { name: 'app-items' });

    await button(page, say('פריט חדש', 'New item')).click();
    await button(page, say('שמירה', 'Save')).click();
    await expect(page.getByRole('alert')).toBeVisible();
    await expectAccessible(page, { name: 'app-new-item' });
    await button(page, say('חזרה', 'Back')).click();

    await tab(page, say('הגדרות', 'Settings')).click();
    await expect(page.getByRole('switch').first()).toBeVisible();
    await expectAccessible(page, { name: 'app-settings' });
    await button(page, say('מחיקת החשבון', 'Delete account')).click();
    await expect(page.getByRole('dialog')).toBeVisible();
    await expectAccessible(page, { name: 'app-delete-account' });
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog')).toHaveCount(0);

    await button(page, say('יציאה', 'Sign out')).click();
    await expect(page.getByLabel(say('כתובת מייל', 'Email address'))).toBeVisible();
    await expectAccessible(page, { name: 'app-sign-in' });
    await page.getByLabel(say('כתובת מייל', 'Email address')).fill('someone@example.com');
    await button(page, say('שליחת קוד', 'Send code')).click();
    await expect(page.getByLabel(say('הקוד', 'Code'), { exact: true })).toBeVisible();
    await expectAccessible(page, { name: 'app-sign-in-code' });

    // Before sign-in too, because the stores ask for it.
    await button(page, say('כתובת אחרת', 'Use another address')).click();
    for (const [name, picture] of [
      [say('מדיניות פרטיות', 'Privacy policy'), 'app-privacy'],
      [say('תנאי שימוש', 'Terms of use'), 'app-terms'],
    ] as const) {
      await button(page, name).click();
      await expect(title(page, name)).toBeVisible();
      await expect(page.getByText(say('טיוטה', 'Draft'))).toBeVisible();
      await expectAccessible(page, { name: picture });
      await button(page, say('חזרה', 'Back')).click();
      await expect(page.getByLabel(say('כתובת מייל', 'Email address'))).toBeVisible();
    }

    // The local server has no page for a wrong address. test/navigation.test.tsx opens a real one.
    await page.goto('/+not-found');
    await expect(title(page, say('הדף לא נמצא', 'Page not found'))).toBeVisible();
    await expectAccessible(page, { name: 'app-not-found' });
  });
}

for (const language of ['עברית', 'English'] as const) {
  test(`every look works on the design page and on a real screen, ${language}`, async ({
    page,
  }) => {
    // Each look on two screens, in two colors.
    test.slow();
    const isHebrew = language === 'עברית';
    const say = (hebrew: string, english: string) => (isHebrew ? hebrew : english);
    await page.goto('/');
    if (!isHebrew) await button(page, language).click();
    await button(page, say('דילוג', 'Skip')).click();
    await tab(page, say('הגדרות', 'Settings')).click();
    const pageTitle = say('עמוד העיצוב', 'Design page');
    // A value inside a sentence has marks around it that nobody sees, and keep its direction.
    const label = (name: string) => `${say('ערכת עיצוב', 'Design theme')}: \u2068${name}\u2069`;
    let last = say('מדויק', 'Precise');
    for (const [name, picture, font] of [
      [last, 'precise', 'IBM Plex Sans Hebrew'],
      [say('נועז', 'Bold'), 'bold', 'Karantina'],
      [say('ידידותי', 'Friendly'), 'friendly', 'Fredoka'],
    ] as const) {
      await button(page, pageTitle).click();
      await expect(title(page, pageTitle)).toBeVisible();
      await button(page, label(last)).click();
      await page.getByRole('radio', { name, exact: true }).click();
      // The checks below turn motion off, and that would stop the window in the middle of closing.
      await expect(page.getByRole('dialog')).toHaveCount(0);
      await expect(button(page, label(name))).toBeVisible();
      last = name;
      // The letters come from the files of the project.
      await expect
        .poll(() =>
          page.evaluate(
            (family) =>
              [...document.fonts].some((f) => f.family.includes(family) && f.status === 'loaded'),
            font.replaceAll(' ', ''),
          ),
        )
        .toBe(true);
      await expectAccessible(page, { name: `app-design-${picture}` });
      await button(page, say('חזרה', 'Back')).click();
      await tab(page, say('פריטים', 'Items')).click();
      await expect(page.getByText('פריט ראשון')).toBeVisible();
      if (picture !== 'precise') await expectAccessible(page, { name: `app-items-${picture}` });
      await tab(page, say('הגדרות', 'Settings')).click();
      if (picture !== 'precise') await expectAccessible(page, { name: `app-settings-${picture}` });
    }
    // Stays after the app is closed.
    await page.reload();
    await button(page, pageTitle).click();
    await expect(button(page, label(last))).toBeVisible();
  });
}

for (const [language, locale] of [
  ['עברית', 'he'],
  ['English', 'en'],
] as const) {
  test(`the window, the date and the tabs of the app work, ${language}`, async ({ page }) => {
    const isHebrew = locale === 'he';
    const say = (hebrew: string, english: string) => (isHebrew ? hebrew : english);
    await page.goto('/');
    if (!isHebrew) await button(page, language).click();
    await button(page, say('דילוג', 'Skip')).click();
    await tab(page, say('הגדרות', 'Settings')).click();
    await button(page, say('עמוד העיצוב', 'Design page')).click();
    const sheet = page.getByRole('dialog');
    const close = sheet.getByRole('button', { name: say('סגירה', 'Close') });

    await button(page, say('פתיחת חלון נשלף', 'Open a sheet')).click();
    await expect(sheet).toBeVisible();
    await expectAccessible(page, { name: 'app-sheet' });
    await close.click();
    await expect(sheet).toHaveCount(0);

    const label = say('תאריך', 'Date');
    const field = page.getByRole('button', { name: RegExp(`^${label}\\. `) });
    await field.click();
    await sheet.getByRole('button', { name: say('הבא', 'Next') }).click();
    await expectAccessible(page, { name: 'app-date' });
    await sheet.getByRole('radio', { name: /15/ }).click();
    await expect(sheet).toHaveCount(0);
    // The day of the person, so the month after the one that is on their phone.
    const now = new Date();
    const next = new Date(Date.UTC(now.getFullYear(), now.getMonth() + 1, 15));
    const chosen = new Intl.DateTimeFormat(locale, { dateStyle: 'long', timeZone: 'UTC' });
    await expect(field).toHaveAccessibleName(`${label}. ${chosen.format(next)}`);
    await field.click();
    await expect(sheet.getByRole('radio', { name: /15/ })).toBeChecked();
    await page.keyboard.press('Escape');
    await expect(sheet).toHaveCount(0);

    const third = page.getByRole('tab', { name: say('פריט שלישי', 'Third item') });
    await third.click();
    await expect(third).toHaveAttribute('aria-selected', 'true');
    await expect(page.getByText(say('התוכן של: ', 'The content of: '))).toContainText(
      say('פריט שלישי', 'Third item'),
    );
  });
}

for (const language of ['עברית', 'English'] as const) {
  test(`the lock hides the app until the person is recognised, ${language}`, async ({ page }) => {
    // The locked screen in every look, each in two colors.
    test.slow();
    const isHebrew = language === 'עברית';
    const say = (hebrew: string, english: string) => (isHebrew ? hebrew : english);
    // LOCAL SUBSTITUTE: a question of the browser plays the phone. OK is a person who was recognised.
    let isRecognised = false;
    let asked = 0;
    page.on('dialog', (dialog) => {
      asked++;
      void (isRecognised ? dialog.accept() : dialog.dismiss());
    });
    const lockedTitle = title(page, say('האפליקציה נעולה', 'The app is locked'));
    const unlock = button(page, say('פתיחת הנעילה', 'Unlock'));
    const lock = page.getByRole('switch', {
      name: say('נעילה בזיהוי פנים או טביעת אצבע', 'Lock with face or fingerprint'),
    });
    const settings = title(page, say('הגדרות', 'Settings'));

    await page.goto('/');
    if (!isHebrew) await button(page, language).click();
    await button(page, say('דילוג', 'Skip')).click();
    await tab(page, say('הגדרות', 'Settings')).click();
    await expect(lock).not.toBeChecked();
    expect(asked).toBe(0);
    await lock.click();
    await expect(page.getByText(say('הזיהוי בוטל', 'You cancelled'))).toBeVisible();
    await expect(lock).not.toBeChecked();
    await expectAccessible(page, { name: 'app-lock-refused' });
    isRecognised = true;
    await lock.click();
    await expect(lock).toBeChecked();
    await expectAccessible(page, { name: 'app-lock-on' });

    isRecognised = false;
    await page.reload();
    await expect(lockedTitle).toBeVisible();
    await expect(settings).toBeHidden();
    await expect(page.getByText('sample@example.com')).toBeHidden();
    await expect(tab(page, say('הגדרות', 'Settings'))).toHaveCount(0);
    await expectAccessible(page, { name: 'app-locked' });
    isRecognised = true;
    await unlock.click();
    await expect(settings).toBeVisible();

    // A link that opens while the app is locked waits under the lock.
    isRecognised = false;
    await page.goto('/items/new');
    await expect(lockedTitle).toBeVisible();
    await expect(page.getByLabel(say('שם', 'Name'), { exact: true })).toBeHidden();
    isRecognised = true;
    await unlock.click();
    await expect(page.getByLabel(say('שם', 'Name'), { exact: true })).toBeVisible();

    // A window is drawn above everything, so it closes and comes back.
    await page.goto('/settings');
    await button(page, say('מחיקת החשבון', 'Delete account')).click();
    await expect(page.getByRole('dialog')).toBeVisible();
    const move = (state: 'hidden' | 'visible', passed: number) =>
      page.evaluate(
        ([next, ms]) => {
          const now = Date.now() + ms;
          Date.now = () => now;
          Object.defineProperty(document, 'visibilityState', { configurable: true, value: next });
          document.dispatchEvent(new Event('visibilitychange'));
        },
        [state, passed] as const,
      );
    isRecognised = false;
    await move('hidden', 0);
    await expect(settings).toBeHidden();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await move('visible', 5_000);
    await expect(page.getByRole('dialog')).toBeVisible();
    await move('hidden', 0);
    await move('visible', 30_000);
    await expect(lockedTitle).toBeVisible();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    isRecognised = true;
    await unlock.click();
    await expect(page.getByRole('dialog')).toBeVisible();
    await page.keyboard.press('Escape');

    let last = say('מדויק', 'Precise');
    for (const [name, picture] of [
      [say('נועז', 'Bold'), 'bold'],
      [say('ידידותי', 'Friendly'), 'friendly'],
    ] as const) {
      isRecognised = true;
      await page.goto('/design');
      await button(page, `${say('ערכת עיצוב', 'Design theme')}: \u2068${last}\u2069`).click();
      await page.getByRole('radio', { name, exact: true }).click();
      await expect(page.getByRole('dialog')).toHaveCount(0);
      last = name;
      isRecognised = false;
      await page.goto('/settings');
      await expect(lockedTitle).toBeVisible();
      await expectAccessible(page, { name: `app-locked-${picture}` });
    }

    // The way out, and then the lock is gone.
    await button(page, say('יציאה', 'Sign out')).click();
    await expect(page.getByLabel(say('כתובת מייל', 'Email address'))).toBeVisible();
    await page.goto('/settings');
    await expect(lock).not.toBeChecked();
  });
}
