import { createClient } from '@supabase/supabase-js';
import { describe, expect, it, vi } from 'vitest';
import type { Database } from '../database.types';
import { messages } from '../i18n';
import {
  blockChangeSchema,
  BLOCK_REASONS,
  kindOf,
  LOG_KINDS,
  parseSetting,
  readJobStatus,
  readLogFilter,
  readPage,
  readSearch,
  showSetting,
  RELEASE_REASONS,
} from './admin';
import { createMemoryAdminRepository } from './memory-admin-repository';
import { createSupabaseAdminRepository } from './supabase-admin-repository';

const USER = '11111111-2222-4333-8444-555555555555';
const NO_FILTER = { kind: null, from: null, until: null, page: 1 };

describe('rules', () => {
  it('has a text for every reason and every kind of line', () => {
    for (const reason of [...BLOCK_REASONS, ...RELEASE_REASONS]) {
      expect(messages.he).toHaveProperty([`reason.${reason}`]);
    }
    for (const [name, { action, target }] of Object.entries(LOG_KINDS)) {
      expect(messages.he).toHaveProperty([`log.${name}`]);
      expect(kindOf(action, target)).toBe(name);
    }
    expect(kindOf('new.thing', 'users')).toBeNull();
  });

  it('asks for a reason that fits', () => {
    const fits = (blocked: boolean, reason: string) =>
      blockChangeSchema.safeParse({ userId: USER, blocked, reason }).success;
    expect([fits(true, 'spam'), fits(false, 'mistake')]).toEqual([true, true]);
    expect([fits(true, 'mistake'), fits(false, 'spam'), fits(true, '')]).toEqual([
      false,
      false,
      false,
    ]);
  });

  it('ignores what makes no sense in the address of a page', () => {
    expect([undefined, '0', '-1', '1.5', 'x', '', '3'].map((page) => readPage({ page }))).toEqual([
      1, 1, 1, 1, 1, 1, 3,
    ]);
    expect(readSearch({ search: ['  a ', 'b'] })).toBe('a');
    expect(readSearch({})).toBe('');
    expect(readSearch({ search: 'x'.repeat(201) })).toBe('x'.repeat(200));
    expect(readJobStatus({ status: 'dead' })).toBe('dead');
    expect(readJobStatus({ status: 'x' })).toBeNull();
    expect(readLogFilter({ kind: 'nope', from: '2026-02-31', until: '2026-02-01' })).toEqual({
      ...NO_FILTER,
      until: '2026-02-01',
    });
    expect(readLogFilter({ kind: 'user_blocked', from: '2026-01-31', page: '2' })).toEqual({
      ...{ kind: 'user_blocked', from: '2026-01-31', until: null, page: 2 },
    });
  });

  it.each([
    [10, '12', 12],
    [10, 'x', null],
    [10, '"12"', null],
    [true, 'false', false],
    ['a', 'b', 'b'],
    [[1], '[2]', [2]],
    [[1], '{}', null],
    [{ a: 1 }, 'null', null],
    ['a', 'x'.repeat(1001), null],
    ['a', 'x'.repeat(1000), 'x'.repeat(1000)],
    [[1], `[2${' '.repeat(997)}]`, [2]],
    [[1], `[2${' '.repeat(998)}]`, null],
    [null, '{}', null],
    [null, 'null', null],
  ])('keeps the kind of a setting: %j, typed %j', (current, typed, expected) => {
    expect(parseSetting({ key: 'sample', value: current }, typed)).toEqual(expected);
  });

  it('shows a word as it is, and everything else as JSON', () => {
    expect(showSetting('a')).toBe('a');
    expect(showSetting([1, 'b'])).toBe('[1,"b"]');
  });

  it('keeps the format of a setting that every phone follows', () => {
    const version = { key: 'minimum_app_version', value: '0.0.0' };
    expect(parseSetting(version, '1.2.0')).toBe('1.2.0');
    expect(parseSetting(version, 'soon')).toBeNull();
  });
});

describe('local substitute', () => {
  it('finds and pages people', async () => {
    const admin = createMemoryAdminRepository();
    const first = await admin.listUsers('', 1);
    expect([first.total, first.entries.length]).toEqual([25, 20]);
    expect((await admin.listUsers('', 2)).entries).toHaveLength(5);
    expect((await admin.listUsers('PERSON-24@', 1)).total).toBe(1);
  });

  it('blocks once, releases, and writes both to the log', async () => {
    const admin = createMemoryAdminRepository();
    const { entries } = await admin.listUsers('person-1@', 1);
    const userId = entries[0]?.id ?? '';
    const block = { userId, blocked: true, reason: 'spam' } as const;
    expect(await admin.setBlocked(block)).toBe('done');
    expect(await admin.setBlocked(block)).toBe('unchanged');
    expect(await admin.getUser(userId)).toMatchObject({ isBlocked: true, openSessions: 0 });
    expect(await admin.setBlocked({ ...block, blocked: false, reason: 'mistake' })).toBe('done');
    expect(await admin.setBlocked({ ...block, userId: USER })).toBe('missing');
    const log = await admin.readLog({ ...NO_FILTER, kind: 'user_blocked', from: '2026-01-05' });
    expect(log.entries.map(({ targetId, details }) => [targetId, details])).toEqual([
      [userId, { reason: 'spam' }],
    ]);
  });

  it('changes a switch and a setting only if nobody else did meanwhile', async () => {
    const admin = createMemoryAdminRepository();
    const [one] = await admin.listSwitches();
    const change = { key: one?.key ?? '', seenAt: one?.updatedAt ?? '', enabled: false };
    expect(await admin.setSwitch(change)).toBe(true);
    expect(await admin.setSwitch(change)).toBe(false);
    const [setting] = await admin.listSettings();
    const seen = { key: setting?.key ?? '', seenAt: setting?.updatedAt ?? '' };
    expect(await admin.setSetting({ ...seen, value: 11 })).toBe(true);
    expect(await admin.setSetting({ ...seen, value: 12 })).toBe(false);
    expect((await admin.listSettings())[0]?.value).toBe(11);
  });

  it('tries a stopped job again once', async () => {
    const admin = createMemoryAdminRepository();
    const { jobs, counts } = await admin.listJobs('dead', 1);
    expect([jobs.length, counts.dead]).toEqual([1, 1]);
    const id = jobs[0]?.id ?? '';
    expect([await admin.retryJob(id), await admin.retryJob(id)]).toEqual([true, false]);
    expect((await admin.listJobs(null, 1)).counts).toMatchObject({ dead: 0, queued: 2 });
  });
});

// The real database is checked in supabase/tests/admin.test.ts. Here: what is sent and what is believed.
describe('with a server', () => {
  const connect = (body: unknown, status = 200) => {
    const requests: Request[] = [];
    const answer: typeof fetch = (input, init) => {
      requests.push(new Request(input, init));
      const headers = { 'content-type': 'application/json' };
      return Promise.resolve(new Response(JSON.stringify(body), { status, headers }));
    };
    const client = createClient<Database>('https://example.supabase.co', 'sb_publishable_x', {
      global: { fetch: vi.fn(answer) },
    });
    return { admin: createSupabaseAdminRepository(client), requests };
  };
  const TIME = '2026-01-02T03:04:05.123456+00:00';

  it('reads people', async () => {
    const row = {
      id: USER,
      email: 'a@example.com',
      display_name: null,
      created_at: TIME,
      last_sign_in_at: null,
      is_blocked: false,
      is_admin: true,
    };
    const { admin } = connect({ total: 1, users: [row] });
    expect(await admin.listUsers('a', 1)).toMatchObject({
      total: 1,
      entries: [{ id: USER, isAdmin: true, displayName: null }],
    });
    expect(await connect(null).admin.getUser(USER)).toBeNull();
  });

  it('filters the log in the database', async () => {
    const { admin, requests } = connect({ total: 0, entries: [] });
    await admin.readLog({ kind: 'switch_changed', from: '2026-01-01', until: null, page: 2 });
    expect(await requests[0]?.json()).toEqual({
      only_action: 'update',
      only_target: 'feature_flags',
      from_day: '2026-01-01',
      page: 2,
    });
  });

  it('changes only the version that the admin saw', async () => {
    const { admin, requests } = connect([]);
    expect(await admin.setSwitch({ key: 'a', seenAt: TIME, enabled: true })).toBe(false);
    const url = new URL(requests[0]?.url ?? '');
    expect(requests[0]?.method).toBe('PATCH');
    expect(url.searchParams.get('key')).toBe('eq.a');
    // Every digit of the time, or the row is never found.
    expect(url.searchParams.get('updated_at')).toBe(`eq.${TIME}`);
    const changed = connect([{ key: 'a' }]).admin;
    expect(await changed.setSetting({ key: 'a', seenAt: TIME, value: 1 })).toBe(true);
  });

  it('checks a change before it is sent', async () => {
    const { admin, requests } = connect('done');
    const bad = { userId: USER, blocked: true, reason: 'mistake' } as const;
    await expect(admin.setBlocked(bad)).rejects.toThrow();
    await expect(admin.retryJob('x')).rejects.toThrow();
    expect(requests).toHaveLength(0);
    expect(await admin.setBlocked({ ...bad, reason: 'abuse' })).toBe('done');
  });

  it.each(['done', 'unchanged', 'missing', 'self', 'admin'])('understands %s', async (result) => {
    const change = { userId: USER, blocked: true, reason: 'spam' } as const;
    expect(await connect(result).admin.setBlocked(change)).toBe(result);
  });

  it('fails clearly when the server refuses or answers something else', async () => {
    const { admin } = connect({ message: 'permission denied', code: '42501' }, 403);
    await expect(admin.listUsers('', 1)).rejects.toThrow('Could not list people');
    await expect(admin.listJobs(null, 1)).rejects.toThrow('Could not list the jobs');
    await expect(connect({ total: 'x' }).admin.listUsers('', 1)).rejects.toThrow();
  });
});
