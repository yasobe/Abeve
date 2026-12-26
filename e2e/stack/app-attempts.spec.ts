import { randomInt } from 'node:crypto';
import { expect, test } from '@playwright/test';
import { openApp } from './app';
import { API_URL, callApi, codeFrom, LIMITED_SIGN_IN_URL, newEmail } from './local';

/** What `rate_limit` in supabase/config.jsonc allows from one network address in five minutes. */
const ALLOWED = 30;

/** Addresses from a range that is kept for documentation. */
const newNetworkAddress = () => `203.0.113.${randomInt(1, 255)}`;

async function post(path: string, body: unknown, from: string) {
  const answer = await fetch(`${LIMITED_SIGN_IN_URL}${path}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-forwarded-for': from },
    body: JSON.stringify(body),
  });
  return answer.status;
}

test('guessing codes is stopped, and the app says why', async ({ page }) => {
  const email = newEmail();
  const attacker = newNetworkAddress();
  // The app talks to the server with the limits, from the address of the attacker.
  await page.route(`${API_URL}/auth/v1/verify*`, (route) =>
    route.continue({
      url: route.request().url().replace(`${API_URL}/auth/v1`, LIMITED_SIGN_IN_URL),
      headers: { ...route.request().headers(), 'x-forwarded-for': attacker },
    }),
  );
  await openApp(page);
  await page.getByLabel('כתובת מייל').fill(email);
  await page.getByRole('button', { name: 'שליחת קוד' }).click();
  const code = await codeFrom(email);

  const wrong = code === '00000000' ? '11111111' : '00000000';
  await page.getByLabel('הקוד', { exact: true }).fill(wrong);
  await page.getByRole('button', { name: 'כניסה', exact: true }).click();
  await expect(page.getByRole('alert')).toContainText('הקוד לא נכון');

  const guess = { email, token: wrong, type: 'email' };
  for (let attempt = 2; attempt <= ALLOWED; attempt++) {
    expect(await post('/verify', guess, attacker), `attempt ${attempt}`).toBe(403);
  }
  expect(await post('/verify', guess, attacker)).toBe(429);

  // From now on even the right code is refused there.
  await page.getByLabel('הקוד', { exact: true }).fill(code);
  await page.getByRole('button', { name: 'כניסה', exact: true }).click();
  await expect(page.getByRole('alert')).toContainText('יותר מדי ניסיונות');

  // The owner of the mailbox, somewhere else, is not locked out.
  expect(await post('/verify', { ...guess, token: code }, '198.51.100.7')).toBe(200);
});

test('asking for codes for many addresses is stopped', async () => {
  const from = newNetworkAddress();
  for (let attempt = 1; attempt <= ALLOWED; attempt++) {
    expect(await post('/otp', { email: newEmail() }, from), `attempt ${attempt}`).toBe(200);
  }
  expect(await post('/otp', { email: newEmail() }, from)).toBe(429);
});

test('a second code to the same address has to wait', async () => {
  const body = { email: newEmail() };
  expect((await callApi('/auth/v1/otp', { method: 'POST', body })).status).toBe(200);
  expect((await callApi('/auth/v1/otp', { method: 'POST', body })).status).toBe(429);
});
