import { createClient } from '@supabase/supabase-js';
import { expect, it } from 'vitest';
import type { Database } from './database.types';
import { createMemoryUserSettings, createSupabaseUserSettings } from './user-settings';

function clientReturning(status: number, body: unknown) {
  const requests: Request[] = [];
  const client = createClient<Database>('https://example.supabase.co', 'sb_publishable_example', {
    auth: { persistSession: false },
    global: {
      fetch: (input, init) => {
        requests.push(new Request(input, init));
        return Promise.resolve(
          new Response(JSON.stringify(body), {
            status,
            headers: { 'content-type': 'application/json' },
          }),
        );
      },
    },
  });
  return { settings: createSupabaseUserSettings(client), requests };
}
const ROW = { locale: 'en', push_enabled: false, email_enabled: true, usage_consent: false };

it('reads and changes only what was asked', async () => {
  const { settings, requests } = clientReturning(200, ROW);
  const expected = { locale: 'en', pushEnabled: false, emailEnabled: true, usageConsent: false };
  expect(await settings.get()).toEqual(expected);
  expect(await settings.update({ pushEnabled: false })).toEqual(expected);
  expect(requests[1]?.method).toBe('PATCH');
  expect(await requests[1]?.json()).toEqual({ push_enabled: false });
  await settings.update({ usageConsent: true });
  expect(await requests[2]?.json()).toEqual({ usage_consent: true });
});

it.each([
  ['the server refuses', 403, { message: 'permission denied' }],
  ['the answer has an unknown language', 200, { ...ROW, locale: 'fr' }],
])('fails when %s', async (_name, status, body) => {
  const { settings } = clientReturning(status, body);
  await expect(settings.get()).rejects.toThrow();
  await expect(settings.update({ locale: 'en' })).rejects.toThrow();
});

it('keeps changes in memory without a server', async () => {
  const settings = createMemoryUserSettings();
  await settings.update({ emailEnabled: false });
  expect(await settings.get()).toEqual({
    locale: 'he',
    pushEnabled: true,
    emailEnabled: false,
    usageConsent: false,
  });
});
