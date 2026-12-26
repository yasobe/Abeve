import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

vi.mock('next/headers', () => ({
  cookies: () => Promise.resolve({ get: () => undefined, getAll: () => [] }),
}));
vi.mock('next/cache', () => ({ revalidatePath: vi.fn() }));

beforeEach(() => {
  vi.resetModules();
  vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', '');
  vi.stubEnv('NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY', '');
});
afterEach(() => {
  vi.unstubAllEnvs();
});

it.each([
  ['demo', true],
  ['development', false],
])('every page in %s says that it is a demo: %s', async (appEnv, isMarked) => {
  vi.stubEnv('NEXT_PUBLIC_APP_ENV', appEnv);
  const { default: RootLayout } = await import('../src/app/layout');
  const html = renderToStaticMarkup(await RootLayout({ children: 'page' }));
  expect(html).toContain('page');
  expect(html.includes('גרסת הדגמה')).toBe(isMarked);
});
