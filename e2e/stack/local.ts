import { expect, type Page } from '@playwright/test';
import pg from 'pg';

/** Helpers for tests against the Supabase on this computer. */

export function setting(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`${name} is missing. Run these tests with: pnpm check:stack`);
  return value;
}
export const API_URL = setting('STACK_API_URL');
/** The same sign-in server, with limits by network address. See scripts/check-stack.mjs. */
export const LIMITED_SIGN_IN_URL = setting('STACK_LIMITED_SIGN_IN_URL');
/** The same sign-in server, after robots are blocked. See scripts/check-stack.mjs. */
export const CAPTCHA_SIGN_IN_URL = setting('STACK_CAPTCHA_SIGN_IN_URL');
const API_KEY = setting('STACK_PUBLISHABLE_KEY');
const MAIL_URL = setting('STACK_MAIL_URL');

/** A new address for every test. example.com never receives mail, and nothing leaves this computer. */
export const newEmail = () => `e2e-${crypto.randomUUID()}@example.com`;

interface Messages {
  messages: { ID: string }[];
}

/** How many messages this address got. */
export async function mailCount(address: string): Promise<number> {
  const query = encodeURIComponent(`to:${address}`);
  const answer = await fetch(`${MAIL_URL}/api/v1/search?query=${query}`);
  return ((await answer.json()) as Messages).messages.length;
}

const SUBJECTS = { he: 'קוד הכניסה שלך', en: 'Your sign-in code' };

/** The newest code that was sent to this address, once `count` messages have arrived. */
export async function codeFrom(
  email: string,
  count = 1,
  mailLocale: keyof typeof SUBJECTS = 'he',
): Promise<string> {
  let ids: string[] = [];
  await expect(async () => {
    const answer = await fetch(
      `${MAIL_URL}/api/v1/search?query=${encodeURIComponent(`to:${email}`)}`,
    );
    ids = ((await answer.json()) as Messages).messages.map(({ ID }) => ID);
    expect(ids).toHaveLength(count);
  }).toPass({ timeout: 10_000 });
  const message = await fetch(`${MAIL_URL}/api/v1/message/${ids[0] ?? ''}`);
  const { Text: text, Subject: subject } = (await message.json()) as Record<string, string>;
  expect(subject).toBe(SUBJECTS[mailLocale]);
  return /\b\d{8}\b/.exec(text ?? '')?.[0] ?? '';
}

export async function callApi(
  path: string,
  { token, method = 'GET', body }: { token?: string; method?: string; body?: unknown } = {},
): Promise<{ status: number; body: unknown }> {
  const answer = await fetch(`${API_URL}${path}`, {
    method,
    headers: {
      apikey: API_KEY,
      'content-type': 'application/json',
      prefer: 'return=representation',
      ...(token !== undefined && { authorization: `Bearer ${token}` }),
    },
    ...(body !== undefined && { body: JSON.stringify(body) }),
  });
  const text = await answer.text();
  return { status: answer.status, body: text === '' ? null : JSON.parse(text) };
}

export interface ApiUser {
  id: string;
  token: string;
}

/** Signs in without a screen, the way an attacker with their own account would. */
export async function signInByApi(email = newEmail()): Promise<ApiUser> {
  expect((await callApi('/auth/v1/otp', { method: 'POST', body: { email } })).status).toBe(200);
  const answer = await callApi('/auth/v1/verify', {
    method: 'POST',
    body: { email, token: await codeFrom(email), type: 'email' },
  });
  expect(answer.status).toBe(200);
  const session = answer.body as { access_token: string; user: { id: string } };
  return { id: session.user.id, token: session.access_token };
}

/** The session that the app keeps in the browser. */
export async function sessionOf(page: Page): Promise<ApiUser> {
  const stored = await page.evaluate(() => {
    const key = Object.keys(localStorage).find((name) => name.endsWith('-auth-token'));
    return key === undefined ? null : localStorage.getItem(key);
  });
  const session = JSON.parse(stored ?? 'null') as { access_token: string; user: { id: string } };
  return { id: session.user.id, token: session.access_token };
}

/** The owner of the database. Only for what no app can do, such as giving a role. */
export async function asOwner(sql: string, params: unknown[] = []): Promise<unknown[]> {
  const url = setting('TEST_DATABASE_URL');
  if (!['127.0.0.1', 'localhost'].includes(new URL(url).hostname)) {
    throw new Error('TEST_DATABASE_URL must point to this computer');
  }
  const client = new pg.Client({ connectionString: url });
  await client.connect();
  try {
    return (await client.query(sql, params)).rows as unknown[];
  } finally {
    await client.end();
  }
}
