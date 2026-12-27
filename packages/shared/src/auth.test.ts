import { createClient } from '@supabase/supabase-js';
import { describe, expect, it, vi } from 'vitest';
import {
  accountExportSchema,
  AuthProblemError,
  emailSchema,
  signInCodeSchema,
  type AuthService,
} from './auth';
import type { Database } from './database.types';
import { createFeatureFlags, loadTelemetrySwitches } from './feature-flags';
import { createMemoryAuthService, LOCAL_SIGN_IN_CODE } from './memory-auth-service';
import { createSupabaseAuthService } from './supabase-auth-service';

const USER = { id: '44444444-4444-4444-8444-444444444444', email: 'a@example.com' };

const problemOf = async (promise: Promise<unknown>) => {
  try {
    await promise;
  } catch (error) {
    if (error instanceof AuthProblemError) return error.problem;
    throw error;
  }
  return 'none';
};

describe('what a person types', () => {
  it.each([
    [' A@Example.COM ', 'a@example.com'],
    ['a+b@example.co.il', 'a+b@example.co.il'],
  ])('accepts the address %j', (typed, email) => {
    expect(emailSchema.parse(typed)).toBe(email);
  });
  it.each(['', 'a', 'a@', 'a@b', 'a b@example.com'])('refuses the address %j', (typed) => {
    expect(emailSchema.safeParse(typed).success).toBe(false);
  });
  it.each(['12345678', ' 1234 5678 ', '1234-5678'])('accepts the code %j', (typed) => {
    expect(signInCodeSchema.parse(typed)).toBe('12345678');
  });
  it.each(['', '1234567', '123456789', '1234567a'])('refuses the code %j', (typed) => {
    expect(signInCodeSchema.safeParse(typed).success).toBe(false);
  });
});

describe('local substitute', () => {
  const signIn = async (auth: AuthService, email = USER.email) => {
    await auth.requestCode(email, 'he');
    await auth.verifyCode(email, LOCAL_SIGN_IN_CODE);
  };

  it('signs in, out, and in again to the same account', async () => {
    const auth = createMemoryAuthService();
    const seen: (string | null)[] = [];
    const stop = auth.onChange((user) => seen.push(user?.email ?? null));
    expect(await auth.currentUser()).toBeNull();
    await signIn(auth);
    const first = await auth.currentUser();
    await auth.signOut();
    expect(await auth.currentUser()).toBeNull();
    await signIn(auth);
    expect(await auth.currentUser()).toEqual(first);
    stop();
    await auth.signOutEverywhere();
    expect(seen).toEqual([USER.email, null, USER.email]);
  });

  it('refuses a wrong code, and stops after five', async () => {
    const auth = createMemoryAuthService();
    await auth.requestCode(USER.email, 'he');
    for (let i = 0; i < 5; i++) {
      expect(await problemOf(auth.verifyCode(USER.email, '00000000'))).toBe('wrong_code');
    }
    expect(await problemOf(auth.verifyCode(USER.email, LOCAL_SIGN_IN_CODE))).toBe(
      'too_many_attempts',
    );
    expect(await auth.currentUser()).toBeNull();
    // A new code starts a new count.
    await signIn(auth);
    expect((await auth.currentUser())?.email).toBe(USER.email);
  });

  it('accepts a code once, and only for the address that asked', async () => {
    const auth = createMemoryAuthService();
    await auth.requestCode(USER.email, 'he');
    expect(await problemOf(auth.verifyCode('b@example.com', LOCAL_SIGN_IN_CODE))).toBe(
      'wrong_code',
    );
    await auth.verifyCode(USER.email, LOCAL_SIGN_IN_CODE);
    await auth.signOut();
    expect(await problemOf(auth.verifyCode(USER.email, LOCAL_SIGN_IN_CODE))).toBe('wrong_code');
  });

  it('deletes the account, so the next sign-in starts a new one', async () => {
    const auth = createMemoryAuthService({ signedInAs: USER.email });
    const first = await auth.currentUser();
    expect((await auth.exportData()).account).toEqual(first);
    await auth.deleteAccount();
    expect(await auth.currentUser()).toBeNull();
    await expect(auth.exportData()).rejects.toThrow('not signed in');
    await signIn(auth);
    expect((await auth.currentUser())?.id).not.toBe(first?.id);
  });
});

/** A real client whose network layer answers from a list, by path. */
function clientWith(answers: Record<string, { status: number; body: unknown }>) {
  const requests: { path: string; query: Record<string, string>; body: unknown }[] = [];
  const client = createClient<Database>('https://example.supabase.co', 'sb_publishable_example', {
    auth: { persistSession: false, autoRefreshToken: false },
    global: {
      fetch: async (input, init) => {
        const request = new Request(input, init);
        const { pathname: path, searchParams } = new URL(request.url);
        const text = await request.text();
        const query = Object.fromEntries(searchParams);
        requests.push({ path, query, body: text === '' ? null : JSON.parse(text) });
        const answer = answers[path];
        if (!answer) throw new TypeError('Failed to fetch');
        return new Response(JSON.stringify(answer.body), {
          status: answer.status,
          headers: { 'content-type': 'application/json' },
        });
      },
    },
  });
  return { client, requests };
}
const serviceWith = (answers: Parameters<typeof clientWith>[0]) => {
  const { client, requests } = clientWith(answers);
  const openSignInPage = vi.fn<(url: string, returnTo: string) => Promise<string | null>>();
  const auth = createSupabaseAuthService(client, {
    openSignInPage,
    returnTo: 'foundation://sign-in',
  });
  return { auth, requests, openSignInPage };
};
const SESSION = {
  access_token: ['e30', 'e30', 'e30'].join('.'),
  refresh_token: 'r',
  token_type: 'bearer',
  expires_in: 3600,
  user: { ...USER, aud: 'authenticated', app_metadata: {}, user_metadata: {}, created_at: '' },
};

describe('supabase', () => {
  it('asks for a code by mail, in the language of the person', async () => {
    const { auth, requests } = serviceWith({ '/auth/v1/otp': { status: 200, body: {} } });
    await auth.requestCode(' A@Example.com', 'en');
    expect(requests).toHaveLength(1);
    expect(requests[0]?.body).toMatchObject({
      email: USER.email,
      create_user: true,
      data: { locale: 'en' },
    });
  });

  it('sends the proof that a person asks, only when there is one', async () => {
    const { auth, requests } = serviceWith({ '/auth/v1/otp': { status: 200, body: {} } });
    await auth.requestCode(USER.email, 'he', 'proof');
    await auth.requestCode(USER.email, 'he');
    const sent = requests.map(
      ({ body }) => (body as Record<string, unknown>)['gotrue_meta_security'],
    );
    expect(sent).toEqual([{ captcha_token: 'proof' }, {}]);
    await expect(auth.requestCode(USER.email, 'he', 'x'.repeat(5000))).rejects.toThrow();
    expect(requests).toHaveLength(2);
  });

  it('sends nothing when the address or the code cannot be right', async () => {
    const { auth, requests } = serviceWith({});
    await expect(auth.requestCode('nobody', 'he')).rejects.toThrow();
    expect(await problemOf(auth.verifyCode(USER.email, '123'))).toBe('wrong_code');
    expect(requests).toEqual([]);
  });

  it('signs in with the code', async () => {
    const { auth, requests } = serviceWith({ '/auth/v1/verify': { status: 200, body: SESSION } });
    await auth.verifyCode(USER.email, '1234 5678');
    expect(requests[0]?.body).toMatchObject({
      email: USER.email,
      token: '12345678',
      type: 'email',
    });
    expect(await auth.currentUser()).toEqual(USER);
  });

  it.each([
    [403, 'otp_expired', 'wrong_code'],
    [403, 'user_banned', 'blocked'],
    [429, 'over_request_rate_limit', 'too_many_attempts'],
    [429, 'over_email_send_rate_limit', 'too_many_attempts'],
    [500, 'unexpected_failure', 'unknown'],
  ])('explains the answer %s %s', async (status, error_code, problem) => {
    const body = { code: status, error_code, msg: 'x' };
    const { auth } = serviceWith({ '/auth/v1/verify': { status, body } });
    expect(await problemOf(auth.verifyCode(USER.email, '12345678'))).toBe(problem);
  });

  it('says when there is no connection', async () => {
    expect(await problemOf(serviceWith({}).auth.requestCode(USER.email, 'he'))).toBe('offline');
  });

  it('forgets a session that was closed on another device', async () => {
    const { auth } = serviceWith({
      '/auth/v1/verify': { status: 200, body: SESSION },
      '/auth/v1/user': {
        status: 403,
        body: { code: 403, error_code: 'session_not_found', msg: 'x' },
      },
    });
    await auth.verifyCode(USER.email, '12345678');
    await auth.checkSession();
    expect(await auth.currentUser()).toBeNull();
  });

  it('keeps the session when the check could not reach the server', async () => {
    const { auth } = serviceWith({ '/auth/v1/verify': { status: 200, body: SESSION } });
    await auth.verifyCode(USER.email, '12345678');
    await auth.checkSession();
    expect(await auth.currentUser()).toEqual(USER);
  });

  it.each([
    ['there is no internet', {}],
    ['the server fails', { '/auth/v1/logout': { status: 500, body: { message: 'x' } } }],
  ])('signs out of this device also when %s', async (_name, logout) => {
    const { auth } = serviceWith({ '/auth/v1/verify': { status: 200, body: SESSION }, ...logout });
    await auth.verifyCode(USER.email, '12345678');
    await auth.signOut();
    expect(await auth.currentUser()).toBeNull();
  });

  it('stays signed in when the other devices could not be signed out', async () => {
    const { auth } = serviceWith({ '/auth/v1/verify': { status: 200, body: SESSION } });
    await auth.verifyCode(USER.email, '12345678');
    expect(await problemOf(auth.signOutEverywhere())).toBe('offline');
    expect(await auth.currentUser()).toEqual(USER);
  });

  it('keeps the person signed in when deleting the account failed', async () => {
    const { auth } = serviceWith({
      '/auth/v1/verify': { status: 200, body: SESSION },
      '/rest/v1/rpc/delete_my_account': { status: 500, body: { message: 'x' } },
    });
    await auth.verifyCode(USER.email, '12345678');
    expect(await problemOf(auth.deleteAccount())).toBe('unknown');
    expect(await auth.currentUser()).toEqual(USER);
  });

  it('says why the account of an admin is not deleted', async () => {
    const { auth } = serviceWith({
      '/auth/v1/verify': { status: 200, body: SESSION },
      '/rest/v1/rpc/delete_my_account': { status: 403, body: { message: 'x', code: '42501' } },
    });
    await auth.verifyCode(USER.email, '12345678');
    expect(await problemOf(auth.deleteAccount())).toBe('has_role');
    expect(await auth.currentUser()).toEqual(USER);
  });

  it('finishes Google sign-in with the code that came back, and allows changing your mind', async () => {
    const { auth, requests, openSignInPage } = serviceWith({
      '/auth/v1/token': { status: 200, body: SESSION },
    });
    openSignInPage.mockResolvedValueOnce(null);
    await auth.signInWith('google');
    expect(requests).toEqual([]);
    openSignInPage.mockResolvedValueOnce('foundation://sign-in?code=abc');
    await auth.signInWith('google');
    const [url, returnTo] = openSignInPage.mock.calls[1] ?? [];
    expect(url).toContain('provider=google');
    expect(returnTo).toBe('foundation://sign-in');
    expect(requests[0]?.body).toMatchObject({ auth_code: 'abc' });
    expect(await auth.currentUser()).toEqual(USER);
  });
});

describe('a session that is on the device', () => {
  const KEY = 'sb-example-auth-token';
  const keep = (session: unknown) => new Map([[KEY, JSON.stringify(session)]]);
  /** The client of the app, with a session that ended an hour ago. */
  function returning(answers: Record<string, { status: number; body: unknown }>, expires_at = 1) {
    const kept = keep({ ...SESSION, expires_at });
    const client = createClient<Database>('https://example.supabase.co', 'sb_publishable_example', {
      auth: {
        autoRefreshToken: false,
        storageKey: KEY,
        storage: {
          getItem: (key) => kept.get(key) ?? null,
          setItem: (key, value) => void kept.set(key, value),
          removeItem: (key) => void kept.delete(key),
        },
      },
      global: {
        fetch: (input) => {
          const answer = answers[new URL(new Request(input).url).pathname];
          if (!answer) return Promise.reject(new TypeError('Failed to fetch'));
          return Promise.resolve(Response.json(answer.body, { status: answer.status }));
        },
      },
    });
    const page = { openSignInPage: () => Promise.resolve(null), returnTo: '' };
    const read = () => Promise.resolve(kept.get(KEY) ?? null);
    return { auth: createSupabaseAuthService(client, page, read), kept };
  }

  it('says whose it is before it was renewed, and also when there is no server', async () => {
    const { auth, kept } = returning({});
    expect(await auth.rememberedUser()).toEqual(USER);
    const heard = vi.fn();
    auth.onChange(heard);
    // It tries again for half a minute before it gives up.
    vi.useFakeTimers();
    const problem = problemOf(auth.currentUser());
    await vi.advanceTimersByTimeAsync(60_000);
    expect(await problem).toBe('offline');
    vi.useRealTimers();
    // Not signed out, so nothing of the person is deleted.
    expect(heard).not.toHaveBeenCalled();
    expect(kept.size).toBe(1);
  });

  it('is not signed out while it is still kept, also when the client says that nobody is here', async () => {
    vi.useFakeTimers();
    const refused = {
      status: 429,
      body: { code: 429, error_code: 'over_request_rate_limit', msg: 'x' },
    };
    const { auth, kept } = returning({ '/auth/v1/token': refused }, Date.now() / 1000 + 30);
    // The server refuses to renew it. It still works for half a minute, so the client keeps it.
    expect(await auth.currentUser()).toEqual(USER);
    vi.setSystemTime(Date.now() + 40_000);
    expect(await auth.currentUser()).toBeNull();
    expect(await problemOf(auth.signOut())).toBe('too_many_attempts');
    expect(kept.size).toBe(1);
    vi.useRealTimers();
  });

  it('is gone after the account was deleted, also when the internet stopped right after it', async () => {
    const deleted = { '/rest/v1/rpc/delete_my_account': { status: 200, body: null } };
    const { auth, kept } = returning(deleted, Date.now() / 1000 + 3600);
    await auth.deleteAccount();
    expect(kept.size).toBe(0);
    expect(await auth.rememberedUser()).toBeNull();
  });

  it('is gone when the server refuses to renew it', async () => {
    const { auth } = returning({
      '/auth/v1/token': {
        status: 400,
        body: { code: 400, error_code: 'refresh_token_not_found', msg: 'x' },
      },
    });
    expect(await auth.currentUser()).toBeNull();
    expect(await auth.rememberedUser()).toBeNull();
  });

  it.each(['', '{', 'null', '{"user":{"id":"x","email":"a"}}'])(
    'is nobody when it cannot be read: %j',
    async (text) => {
      const { client } = clientWith({});
      const page = { openSignInPage: () => Promise.resolve(null), returnTo: '' };
      const auth = createSupabaseAuthService(client, page, () => Promise.resolve(text));
      expect(await auth.rememberedUser()).toBeNull();
      expect(await createSupabaseAuthService(client, page).rememberedUser()).toBeNull();
    },
  );
});

describe('switches', () => {
  const PATH = '/rest/v1/feature_flags';
  it('are read from the server', async () => {
    const { client } = clientWith({
      [PATH]: { status: 200, body: [{ key: 'sign_in_google', enabled: true }] },
    });
    expect(await createFeatureFlags(client).load()).toEqual({
      sign_in_google: true,
      sign_in_apple: false,
    });
  });
  it('are on only when the server says so, and only these are asked for', async () => {
    const body = [
      ...[
        { key: 'sign_in_google', enabled: false },
        { key: 'sign_in_apple', enabled: true },
      ],
      ...[{ key: 'send_problems_to_sentry', enabled: true }],
      ...[{ key: 'send_usage_to_posthog', enabled: false }],
    ];
    const { client, requests } = clientWith({ [PATH]: { status: 200, body } });
    expect(await createFeatureFlags(client).load()).toEqual({
      ...{ sign_in_google: false, sign_in_apple: true },
    });
    expect(await loadTelemetrySwitches(client)).toEqual({ problems: true, usage: false });
    expect(requests.map(({ query }) => query)).toEqual([
      { select: 'key,enabled', key: 'in.(sign_in_google,sign_in_apple)' },
      { select: 'key,enabled', key: 'in.(send_problems_to_sentry,send_usage_to_posthog)' },
    ]);
    const other = [{ key: 'send_usage_to_posthog', enabled: true }];
    const second = clientWith({ [PATH]: { status: 200, body: other } }).client;
    expect(await loadTelemetrySwitches(second)).toEqual({ problems: false, usage: true });
  });
  it('are off without a server, and that is not a problem', async () => {
    const log = vi.spyOn(console, 'error');
    expect(await loadTelemetrySwitches(null)).toEqual({ problems: false, usage: false });
    expect(log).not.toHaveBeenCalled();
  });
  it('that could not be read are written to the log with the reason', async () => {
    const log = vi.spyOn(console, 'error').mockImplementationOnce(() => undefined);
    await createFeatureFlags(clientWith({ [PATH]: { status: 500, body: {} } }).client).load();
    const reason: unknown = log.mock.lastCall?.[1];
    expect(reason).toMatchObject({ message: 'Could not load the switches' });
  });
  it.each([
    ['the server fails', { [PATH]: { status: 500, body: {} } }],
    ['the answer makes no sense', { [PATH]: { status: 200, body: [{ key: 1 }] } }],
    ['there is no connection', {}],
  ])('are off when %s', async (_name, answers: Parameters<typeof clientWith>[0]) => {
    vi.spyOn(console, 'error').mockImplementationOnce(() => undefined);
    expect(await createFeatureFlags(clientWith(answers).client).load()).toEqual({
      sign_in_google: false,
      sign_in_apple: false,
    });
  });
});

it('an export without the account, and a problem without its name, are not accepted', () => {
  const account = { id: USER.id, email: USER.email };
  expect(accountExportSchema.parse({ account, items: [] })).toEqual({ account, items: [] });
  expect(accountExportSchema.safeParse({}).success).toBe(false);
  expect(accountExportSchema.safeParse({ account: {} }).success).toBe(false);
  expect(new AuthProblemError('blocked')).toMatchObject({
    ...{ name: 'AuthProblemError', message: 'Sign-in problem: blocked' },
  });
});
