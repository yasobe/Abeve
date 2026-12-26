import { expect, test } from '@playwright/test';
import { callApi, codeFrom, newEmail } from './local';

test('guessing a code is stopped, and the app says why', async ({ page }) => {
  const email = newEmail();
  await page.goto('/');
  await page.getByLabel('כתובת מייל').fill(email);
  await page.getByRole('button', { name: 'שליחת קוד' }).click();
  const code = await codeFrom(email);

  await page
    .getByLabel('הקוד', { exact: true })
    .fill(code === '00000000' ? '11111111' : '00000000');
  await page.getByRole('button', { name: 'כניסה', exact: true }).click();
  await expect(page.getByRole('alert')).toContainText('הקוד לא נכון');

  let refusedAfter = 0;
  for (let attempt = 1; attempt <= 40 && refusedAfter === 0; attempt++) {
    const body = { email, token: String(attempt).padStart(8, '0'), type: 'email' };
    const { status } = await callApi('/auth/v1/verify', { method: 'POST', body });
    if (status === 429) refusedAfter = attempt;
    else expect(status).toBe(403);
  }
  expect(refusedAfter).toBeGreaterThan(0);

  // Now even the right code is refused.
  await page.getByLabel('הקוד', { exact: true }).fill(code);
  await page.getByRole('button', { name: 'כניסה', exact: true }).click();
  await expect(page.getByRole('alert')).toContainText('יותר מדי ניסיונות');
});

test('a second code to the same address has to wait', async () => {
  const body = { email: newEmail() };
  expect((await callApi('/auth/v1/otp', { method: 'POST', body })).status).toBe(200);
  expect((await callApi('/auth/v1/otp', { method: 'POST', body })).status).toBe(429);
});
