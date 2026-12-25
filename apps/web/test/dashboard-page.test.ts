import { afterEach, beforeEach, expect, it, vi } from 'vitest';

// Runs the real page, so removing its guard fails here. It is the only protection until sign-in exists.
const fetchSpy = vi.fn();

beforeEach(() => {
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
  const { default: DashboardPage } = await import('../src/app/dashboard/page');
  await expect(DashboardPage()).rejects.toThrow('NEXT_HTTP_ERROR_FALLBACK;404');
  expect(fetchSpy).not.toHaveBeenCalled();
});
