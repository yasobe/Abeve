import { expect, test } from '@playwright/test';
import { callApi, CAPTCHA_SIGN_IN_URL, codeFrom, mailCount, newEmail, setting } from './local';

/** The sign-in server as it is after robots are blocked. */
async function post(path: string, body: object) {
  const answer = await fetch(`${CAPTCHA_SIGN_IN_URL}${path}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', apikey: setting('STACK_PUBLISHABLE_KEY') },
    body: JSON.stringify(body),
  });
  return { status: answer.status, body: (await answer.json()) as Record<string, unknown> };
}

test('after robots are blocked, a request without a proof gets no mail', async () => {
  const email = newEmail();
  for (const path of ['/otp', '/signup', '/magiclink', '/recover']) {
    const answer = await post(path, { email });
    expect(answer, path).toMatchObject({ status: 400, body: { error_code: 'captcha_failed' } });
  }
  expect(await mailCount(email)).toBe(0);
  // The usual server is open, because the check is off until the screens have it.
  expect((await callApi('/auth/v1/otp', { method: 'POST', body: { email } })).status).toBe(200);
});

test('after robots are blocked, who already has a code or a session is not stopped', async () => {
  const email = newEmail();
  await callApi('/auth/v1/otp', { method: 'POST', body: { email } });
  const signedIn = await post('/verify', { email, token: await codeFrom(email), type: 'email' });
  expect(signedIn.status).toBe(200);
  const refreshed = await post('/token?grant_type=refresh_token', {
    refresh_token: signedIn.body['refresh_token'],
  });
  expect(refreshed.status).toBe(200);
});
