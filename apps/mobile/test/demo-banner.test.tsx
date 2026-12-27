import { renderRouter, screen } from 'expo-router/testing-library';
import { preferences } from '@/lib/preferences-store';

const mockConfig = { appEnv: 'demo', supabase: null };

jest.mock('@/lib/storage', () => {
  const { fakeStorage } = jest.requireActual<typeof import('./support')>('./support');
  return { storage: fakeStorage() };
});
jest.mock('@/lib/env', () => ({
  config: mockConfig,
  telemetryConfig: { sentry: null, posthogKey: null },
}));
jest.mock('@/lib/platform', () => ({
  platform: { returnsToPage: false, returnTo: '', openSignInPage: () => Promise.resolve(null) },
  applyLocale: jest.fn(),
  applyTheme: jest.fn(),
  onAppActive: () => () => undefined,
  onConnectionChange: () => () => undefined,
  onUncaughtError: jest.fn(),
  saveTextFile: jest.fn(),
}));

beforeEach(() => {
  preferences.set({ welcomeSeen: true, locale: null, accountLocale: null });
});

it.each([
  ['demo', '/', 'פריטים', 1],
  ['demo', '/settings', 'הגדרות', 1],
  ['development', '/', 'פריטים', 0],
])('in %s the screen %s says that it is a demo', async (appEnv, path, title, count) => {
  mockConfig.appEnv = appEnv;
  await renderRouter('./src/app', { initialUrl: path });
  expect(await screen.findByRole('heading', { name: title })).toBeTruthy();
  expect(screen.queryAllByText(/גרסת הדגמה/)).toHaveLength(count);
});
