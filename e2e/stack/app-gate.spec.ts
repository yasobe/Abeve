import { expect, test, type Page } from '@playwright/test';
import { expectAccessible } from '../accessibility';
import { button, openApp } from './app';
import { asOwner } from './local';

const maintenance = (isOn: boolean) =>
  asOwner(`update public.feature_flags set enabled = $1 where key = 'maintenance'`, [isOn]);
const minimumVersion = (version: string) =>
  asOwner(
    `update public.app_settings set value = to_jsonb($1::text) where key = 'minimum_app_version'`,
    [version],
  );
const title = (page: Page, name: string) => page.getByRole('heading', { name, exact: true });
/** Reading the status takes a moment, and the app opens without waiting for it. */
const again = async (page: Page, name: string) => {
  await page.reload();
  await expect(title(page, name)).toBeVisible();
};

// The other tests need an open app.
test.afterEach(async () => {
  await maintenance(false);
  await minimumVersion('0.0.0');
});

test('during a repair the app shows only that, and opens again when it is over', async ({
  page,
}) => {
  await openApp(page);
  await maintenance(true);
  await again(page, 'חוזרים עוד מעט');
  await expect(page.getByLabel('כתובת מייל')).toHaveCount(0);
  await expectAccessible(page, { name: 'app-maintenance' });
  await maintenance(false);
  await button(page, 'ניסיון נוסף').click();
  await expect(page.getByLabel('כתובת מייל')).toBeVisible();

  await button(page, 'English').click();
  await maintenance(true);
  await again(page, 'Back soon');
  await expectAccessible(page, { name: 'app-maintenance' });
});

test('an old app asks for an update, and a newer one does not', async ({ page }) => {
  await openApp(page);
  await minimumVersion('999.0.0');
  await again(page, 'צריך לעדכן את האפליקציה');
  await expectAccessible(page, { name: 'app-update' });
  // In a browser the update is a new load of the page. The version is still old, so it asks again.
  await Promise.all([page.waitForEvent('load'), button(page, 'לעדכון').click()]);
  await expect(title(page, 'צריך לעדכן את האפליקציה')).toBeVisible();
  await minimumVersion('0.1.0');
  await button(page, 'ניסיון נוסף').click();
  await expect(page.getByLabel('כתובת מייל')).toBeVisible();

  await button(page, 'English').click();
  await minimumVersion('999.0.0');
  await again(page, 'Please update the app');
  await expectAccessible(page, { name: 'app-update' });
});
