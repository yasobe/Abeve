import { createElement, type ReactNode } from 'react';
import { prerender } from 'react-dom/static';
import { describe, expect, it, vi } from 'vitest';
import { LanguageProvider } from '../src/language';
import { SourceLine } from '../src/project/frame';
import { CheckTag, IphoneTag, ServiceTag, StageTag, TaskTag } from '../src/project/states';

vi.hoisted(() => {
  vi.stubEnv('NEXT_PUBLIC_APP_ENV', 'development');
  vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', 'https://example.supabase.co');
  vi.stubEnv('NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY', 'sb_publishable_example');
});
vi.mock('next/headers', () => ({ cookies: () => Promise.resolve({ get: () => undefined }) }));
vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh: () => undefined }) }));

async function draw(children: ReactNode): Promise<string> {
  const { prelude } = await prerender(createElement(LanguageProvider, { locale: 'he', children }));
  return new Response(prelude).text();
}

describe('what is not known is never drawn as if all is well', () => {
  it.each([
    ['a stage', () => createElement(StageTag, { state: 'unknown' })],
    ['a task', () => createElement(TaskTag, { state: 'unknown' })],
    ['a task on a phone', () => createElement(IphoneTag, { answer: 'unknown' })],
    ['a service', () => createElement(ServiceTag, { state: 'unknown' })],
    ['a check', () => createElement(CheckTag, { result: 'unknown' })],
  ])('%s', async (_name, tag) => {
    const html = await draw(tag());
    expect(html).toContain('לא ידוע');
    expect(html).toContain('data-tone="unknown"');
  });

  it('a check that nobody did', async () => {
    expect(await draw(createElement(CheckTag, { result: 'unchecked' }))).toContain('לא נבדק');
  });

  it('a document without a date', async () => {
    const of = { path: 'docs/STATUS.md', updated: null };
    expect(await draw(createElement(SourceLine, { of }))).toMatch(/עודכן: .?לא ידוע/);
  });
});

it.each([
  ['project', () => import('../src/app/project/error')],
  ['learn', () => import('../src/app/learn/error')],
])('a page of %s that failed offers to try again', async (_name, load) => {
  const { default: PageFailed } = await load();
  const html = await draw(createElement(PageFailed, { reset: () => undefined }));
  expect(html).toContain('role="alert"');
  expect(html).toContain('ניסיון נוסף');
});
