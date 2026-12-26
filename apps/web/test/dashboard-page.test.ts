import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

// Runs the real page, so removing its guard fails here.
const fetchSpy = vi.fn<typeof fetch>();

let jar: { name: string; value: string }[] = [];
vi.mock('next/headers', () => ({
  cookies: () =>
    Promise.resolve({
      get: (name: string) => jar.find((cookie) => cookie.name === name),
      getAll: () => jar,
      set: () => undefined,
    }),
}));

beforeEach(() => {
  jar = [];
  fetchSpy.mockReset();
  vi.resetModules();
  vi.stubGlobal('fetch', fetchSpy);
  vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', 'https://example.supabase.co');
  vi.stubEnv('NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY', 'sb_publishable_example');
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

it.each(['staging', 'production'])('dashboard page is not found in %s', async (appEnv) => {
  vi.stubEnv('NEXT_PUBLIC_APP_ENV', appEnv);
  const { default: DashboardPage, generateMetadata } = await import('../src/app/dashboard/page');
  await expect(DashboardPage()).rejects.toThrow('NEXT_HTTP_ERROR_FALLBACK;404');
  // A title would tell that the page exists.
  expect(await generateMetadata()).toEqual({});
  expect(fetchSpy).not.toHaveBeenCalled();
});

describe('with a session', () => {
  const USER = {
    id: '55555555-5555-4555-8555-555555555555',
    aud: 'authenticated',
    email: 'a@b.co',
  };
  const answer = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

  beforeEach(() => {
    vi.stubEnv('NEXT_PUBLIC_APP_ENV', 'production');
    const session = {
      access_token: ['e30', 'e30', 'e30'].join('.'),
      refresh_token: 'r',
      token_type: 'bearer',
      expires_in: 3600,
      expires_at: Math.floor(Date.now() / 1000) + 3600,
      user: USER,
    };
    const value = `base64-${Buffer.from(JSON.stringify(session)).toString('base64url')}`;
    jar = [{ name: 'sb-example-auth-token', value }];
  });
  const open = async () => {
    const { default: DashboardPage } = await import('../src/app/dashboard/page');
    return DashboardPage();
  };

  it.each([
    ['the person is not an admin', () => answer(false)],
    ['the answer is not a clear yes', () => answer('true')],
    ['the database refuses', () => answer({ message: 'permission denied' }, 403)],
  ])('stays closed when %s', async (_name, isAdmin) => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    fetchSpy.mockImplementation(() => Promise.resolve(isAdmin()));
    await expect(open()).rejects.toThrow('NEXT_HTTP_ERROR_FALLBACK;404');
    expect(fetchSpy).toHaveBeenCalledTimes(1);
    expect(requestedPath(0)).toBe('/rest/v1/rpc/is_admin');
  });

  it('opens for an admin', async () => {
    fetchSpy.mockResolvedValueOnce(answer(true)).mockResolvedValueOnce(answer([]));
    await expect(open()).resolves.toBeTruthy();
    expect(requestedPath(1)).toBe('/rest/v1/items');
  });

  function requestedPath(call: number) {
    const [input] = fetchSpy.mock.calls[call] ?? [];
    return input === undefined
      ? null
      : new URL(input instanceof Request ? input.url : input).pathname;
  }
});
