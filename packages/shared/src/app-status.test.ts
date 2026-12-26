import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { describe, expect, it } from 'vitest';
import { fitsSetting } from './app-settings';
import { gateFor, isOlder, loadAppStatus, OPEN } from './app-status';
import type { Database } from './database.types';

describe('a version', () => {
  it.each([
    ['1.0.0', '1.0.1', true],
    ['1.9.0', '1.10.0', true],
    ['1.10.0', '1.9.0', false],
    ['1.9.9', '2.0.0', true],
    ['2.0.0', '1.9.9', false],
    ['1.2.3', '1.2.3', false],
    // A version that cannot be read must never close the app for everyone.
    ['', '1.0.0', false],
    ['1.0', '2.0.0', false],
    ['1.0.0', 'soon', false],
  ])('%s against %s', (version, minimum, expected) => {
    expect(isOlder(version, minimum)).toBe(expected);
  });
});

it('repair comes before an update, and an app that is new enough is open', () => {
  const old = { ...OPEN, minimumVersion: '2.0.0' };
  expect(gateFor(old, '1.0.0')).toBe('update');
  expect(gateFor(old, '2.0.0')).toBe('open');
  expect(gateFor({ ...old, isUnderMaintenance: true }, '1.0.0')).toBe('maintenance');
  expect(gateFor(OPEN, '0.1.0')).toBe('open');
});

/** A server with these rows. Only what loadAppStatus uses. */
function server(flags: unknown, settings: unknown, error: unknown = null) {
  const table = (rows: unknown) => {
    const answer = { retry: () => Promise.resolve({ data: rows, error }) };
    return { select: () => ({ eq: () => answer, in: () => answer }) };
  };
  return {
    from: (name: string) => table(name === 'feature_flags' ? flags : settings),
  } as unknown as SupabaseClient<Database>;
}

describe('the status of the app', () => {
  const IOS = 'https://apps.apple.com/app/id1';
  const ANDROID = 'https://play.google.com/store/apps/details?id=com.example';
  const rows = (version: unknown, ios: unknown, android: unknown) => [
    { key: 'minimum_app_version', value: version },
    { key: 'app_store_url', value: ios },
    { key: 'play_store_url', value: android },
  ];

  it('is read from the switch and the settings', async () => {
    expect(await loadAppStatus(server([{ enabled: true }], rows('1.2.0', IOS, ANDROID)))).toEqual({
      isUnderMaintenance: true,
      minimumVersion: '1.2.0',
      storeUrls: { ios: IOS, android: ANDROID },
    });
    expect((await loadAppStatus(server([{ enabled: false }], []))).isUnderMaintenance).toBe(false);
  });

  it('is open without a server, without rows, and with values that make no sense', async () => {
    expect(await loadAppStatus(null)).toEqual({
      ...{ isUnderMaintenance: false, minimumVersion: '0.0.0' },
      storeUrls: { ios: '', android: '' },
    });
    expect(await loadAppStatus(server([], []))).toEqual(OPEN);
    const strange = rows('soon', 'https://evil.example.com', ANDROID.replace('https', 'http'));
    expect(await loadAppStatus(server([], strange))).toEqual(OPEN);
    expect(await loadAppStatus(server([], rows(3, IOS.replace('id1', 'a b'), null)))).toEqual(OPEN);
    expect(await loadAppStatus(server([], rows(['1.2.0'], [IOS], [ANDROID])))).toEqual(OPEN);
  });

  it('asks only for what every phone follows, and once', async () => {
    const asked: string[] = [];
    const client = createClient<Database>('https://example.supabase.co', 'sb_publishable_x', {
      global: {
        fetch: (input) => {
          const { pathname, searchParams } = new URL(new Request(input).url);
          asked.push([pathname, searchParams.get('select'), searchParams.get('key')].join(' '));
          return Promise.resolve(new Response('{}', { status: 503 }));
        },
      },
    });
    await expect(loadAppStatus(client)).rejects.toThrow('status');
    expect(asked.sort()).toEqual([
      '/rest/v1/app_settings key,value in.(minimum_app_version,app_store_url,play_store_url)',
      '/rest/v1/feature_flags enabled eq.maintenance',
    ]);
  });

  it.each(['feature_flags', 'app_settings'])('fails when only %s has no answer', async (broken) => {
    const [good, bad] = [server([], []), server([], [], new Error('no'))];
    const from = (name: 'feature_flags' | 'app_settings') =>
      (name === broken ? bad : good).from(name);
    const client = { from } as unknown as SupabaseClient<Database>;
    await expect(loadAppStatus(client)).rejects.toThrow('status');
  });

  it('says when there is no answer, so what was known stays', async () => {
    await expect(loadAppStatus(server(null, null, new Error('no')))).rejects.toThrow('status');
  });
});

it('a setting that every phone follows has a format, and another one does not', () => {
  expect(fitsSetting('minimum_app_version', '1.2.0')).toBe(true);
  expect(fitsSetting('minimum_app_version', '')).toBe(true);
  expect(fitsSetting('minimum_app_version', '1.2')).toBe(false);
  expect(fitsSetting('minimum_app_version', 12)).toBe(false);
  expect(fitsSetting('app_store_url', '')).toBe(true);
  expect(fitsSetting('app_store_url', 'https://apps.apple.com/app/id1')).toBe(true);
  expect(fitsSetting('app_store_url', 'https://apps.apple.com.example.com/app/id1')).toBe(false);
  expect(fitsSetting('play_store_url', '')).toBe(true);
  expect(fitsSetting('play_store_url', 'https://play.google.com/store/apps/details?id=a')).toBe(
    true,
  );
  expect(fitsSetting('play_store_url', 'https://play.google.com/')).toBe(false);
  expect(fitsSetting('sample', { any: 'thing' })).toBe(true);
  expect(fitsSetting('toString', 'x')).toBe(true);
});

it('nothing may come before or after a version or an address', () => {
  const fits = (key: string, values: unknown[]) =>
    values.filter((value) => fitsSetting(key, value));
  const versions = ['x1.2.0', '1.2.0x', '1.2.0.1', '1..0', '.1.0', '1.0.', '1x2x0', ['1.2.0']];
  expect(fits('minimum_app_version', versions)).toEqual([]);
  expect(fits('minimum_app_version', ['12345.0.0', '0.12345.0', '0.0.12345'])).toEqual([]);
  expect(fits('minimum_app_version', ['1234.1234.1234'])).toHaveLength(1);
  const ios = 'https://apps.apple.com/';
  const android = 'https://play.google.com/store/apps/';
  expect(fits('app_store_url', [ios, `x${ios}a`, `${ios}a b`, `${ios}a\nb`])).toEqual([]);
  expect(fits('play_store_url', [android, `x${android}a`, `${android}a b`])).toEqual([]);
});
