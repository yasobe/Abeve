import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { actAs, createTestDatabase, type Person, type TestDatabase } from './database';
import { addPeople, ADMIN, ALICE, BOB, GUEST } from './people';

let db: TestDatabase;
/** The role and the second step exist, but this session passed only the first one. */
const ONE_STEP: Person = { ...ADMIN, aal: 'aal1' };
const DEAD_JOB = '40000000-0000-4000-8000-000000000001';

beforeAll(async () => {
  db = await createTestDatabase();
  await addPeople(db);
}, 60_000);
afterAll(() => db.close());

beforeEach(async () => {
  await db.query(
    `update auth.users set banned_until = null, created_at = now() where id in ($1, $2, $3)`,
    [ALICE.userId, BOB.userId, ADMIN.userId],
  );
  await db.query(
    `insert into auth.sessions (id, user_id, aal) values ($1, $2, 'aal1') on conflict (id) do nothing`,
    [BOB.sessionId, BOB.userId],
  );
  await db.exec(`
    delete from public.audit_log where true;
    delete from private.jobs where true;
    insert into private.jobs (id, kind, payload, idempotency_key, status, attempts, last_error, finished_at)
    values ('${DEAD_JOB}', 'test.work', '{"private": "content"}', 'dead', 'dead', 5, 'HTTP 500', now());
  `);
});

async function call<T>(person: Person, sql: string, params: unknown[] = []): Promise<T> {
  const { rows } = await actAs(db, person, (tx) =>
    tx.query<{ value: T }>(`select ${sql} as value`, params),
  );
  return rows[0]?.value as T;
}
const logged = async () =>
  (
    await db.query(
      'select actor_id, action, target_type, target_id, details from audit_log order by id',
    )
  ).rows;

describe('every action of the dashboard', () => {
  const ACTIONS: [string, string][] = [
    ['list people', `public.admin_list_users('', 1)`],
    ['open a person', `public.admin_get_user('${BOB.userId}')`],
    ['block', `public.admin_set_blocked('${BOB.userId}', true, 'spam')`],
    ['release', `public.admin_set_blocked('${BOB.userId}', false, 'mistake')`],
    ['read the log', 'public.admin_read_log()'],
    ['list jobs', 'public.admin_list_jobs()'],
    ['try a job again', `public.admin_retry_job('${DEAD_JOB}')`],
  ];
  const state = async () => [
    (await db.query('select id, banned_until from auth.users order by id')).rows,
    (await db.query('select id from auth.sessions order by id')).rows,
    (await db.query('select id, status, max_attempts from private.jobs order by id')).rows,
    await logged(),
  ];

  describe.each(ACTIONS)('%s', (_name, sql) => {
    it.each<[string, Person]>([
      ['a visitor', GUEST],
      ['a user', ALICE],
      ['an admin with one step', ONE_STEP],
      ['an admin who signed out', { ...ADMIN, sessionId: ALICE.sessionId }],
    ])('is refused to %s, and changes nothing', async (_who, person) => {
      const before = await state();
      await expect(call(person, sql)).rejects.toThrow('permission denied');
      expect(await state()).toEqual(before);
    });

    it('is open to an admin with two steps', async () => {
      await expect(call(ADMIN, sql)).resolves.not.toBeNull();
    });
  });

  it('covers every function that has admin in its name', async () => {
    const { rows } = await db.query<{ name: string }>(
      `select proname as name from pg_proc
       where pronamespace = 'public'::regnamespace and proname like 'admin%' order by 1`,
    );
    const tested = new Set(ACTIONS.map(([, sql]) => /admin_\w+/.exec(sql)?.[0]));
    expect(rows.map(({ name }) => name)).toEqual([...tested].sort());
  });
});

describe('people', () => {
  interface Users {
    total: number;
    users: Record<string, unknown>[];
  }
  const list = (search: string, page = 1) =>
    call<Users>(ADMIN, 'public.admin_list_users($1, $2)', [search, page]);

  it('are found by a part of the address or the name, in any case', async () => {
    await db.query(`update profiles set display_name = 'Zed_100%' where user_id = $1`, [
      ALICE.userId,
    ]);
    for (const search of ['ALICE@test', ' zed_100% ', ALICE.userId]) {
      const { total, users } = await list(search);
      expect([total, users.map(({ id }) => id)], search).toEqual([1, [ALICE.userId]]);
    }
    // These have a meaning in a pattern. Here they are only letters.
    expect((await list('zed%1')).total).toBe(0);
    expect((await list(`' or true --`)).total).toBe(0);
  });

  it('come in pages, without repeating or skipping anyone', async () => {
    await db.exec(`insert into auth.users (id, email, created_at)
      select gen_random_uuid(), 'page-' || n || '@test.example.com', now() from generate_series(1, 25) n`);
    const pages = [await list('page-'), await list('page-', 2), await list('page-', 3)];
    expect(pages.map(({ total, users }) => [total, users.length])).toEqual([
      [25, 20],
      [25, 5],
      [25, 0],
    ]);
    expect(new Set(pages.flatMap(({ users }) => users.map(({ id }) => id))).size).toBe(25);
    expect((await list('page-', -1)).users).toHaveLength(20);
    await db.exec(`delete from auth.users where email like 'page-%'`);
  });

  it('show only what an admin may know', async () => {
    await db.query(`insert into items (owner_id, title) values ($1, 'very private')`, [BOB.userId]);
    const person = await call<Record<string, unknown>>(ADMIN, 'public.admin_get_user($1)', [
      BOB.userId,
    ]);
    expect(Object.keys(person).sort()).toEqual([
      'created_at',
      'display_name',
      'email',
      'has_second_step',
      'id',
      'is_admin',
      'is_blocked',
      'last_sign_in_at',
      'locale',
      'open_sessions',
    ]);
    expect(person).toMatchObject({ is_admin: false, is_blocked: false, open_sessions: 1 });
    expect(await call(ADMIN, 'public.admin_get_user(gen_random_uuid())')).toBeNull();
  });
});

describe('blocking', () => {
  const setBlocked = (target: string | null, blocked: boolean, reason: string) =>
    call<string>(ADMIN, 'public.admin_set_blocked($1, $2, $3)', [target, blocked, reason]);

  it('closes the account at once, and releasing opens it again', async () => {
    const canRead = async () =>
      (await actAs(db, BOB, (tx) => tx.query('select 1 from profiles'))).rows.length === 1;
    expect(await canRead()).toBe(true);
    expect(await setBlocked(BOB.userId, true, 'abuse')).toBe('done');
    expect(await canRead()).toBe(false);
    expect(
      (await db.query('select 1 from auth.sessions where user_id = $1', [BOB.userId])).rows,
    ).toEqual([]);
    expect(await setBlocked(BOB.userId, true, 'abuse')).toBe('unchanged');
    expect(await setBlocked(BOB.userId, false, 'mistake')).toBe('done');
    const { rows } = await db.query('select banned_until from auth.users where id = $1', [
      BOB.userId,
    ]);
    expect(rows).toEqual([{ banned_until: null }]);
    // Only what really changed is in the log, with the reason.
    expect(await logged()).toEqual([
      expect.objectContaining({
        action: 'user.block',
        target_id: BOB.userId,
        details: { reason: 'abuse' },
      }),
      expect.objectContaining({
        action: 'user.unblock',
        target_id: BOB.userId,
        details: { reason: 'mistake' },
      }),
    ]);
  });

  it('never locks out an admin', async () => {
    expect(await setBlocked(ADMIN.userId, true, 'spam')).toBe('self');
    await db.query(`insert into user_roles (user_id, role) values ($1, 'admin')`, [ALICE.userId]);
    expect(await setBlocked(ALICE.userId, true, 'spam')).toBe('admin');
    await db.query('delete from user_roles where user_id = $1', [ALICE.userId]);
  });

  it('needs a reason from the list, for a person who exists', async () => {
    for (const reason of ['', 'because of a@b.co', 'resolved']) {
      await expect(setBlocked(BOB.userId, true, reason)).rejects.toThrow('unknown reason');
    }
    await expect(
      call(ADMIN, 'public.admin_set_blocked($1, true, null)', [BOB.userId]),
    ).rejects.toThrow('unknown reason');
    expect(await setBlocked('00000000-0000-4000-8000-000000000000', true, 'spam')).toBe('missing');
    expect(await logged()).toEqual([]);
  });
});

describe('the log', () => {
  interface Log {
    total: number;
    entries: { action: string; actor_email: string | null; details: unknown }[];
  }
  const read = (args = '') => call<Log>(ADMIN, `public.admin_read_log(${args})`);

  it('has every action of an admin, and never what was searched', async () => {
    await call(ADMIN, `public.admin_list_users('bob@test')`);
    await call(ADMIN, 'public.admin_get_user($1)', [BOB.userId]);
    await call(ADMIN, 'public.admin_set_blocked($1, true, $2)', [BOB.userId, 'spam']);
    await call(ADMIN, 'public.admin_retry_job($1)', [DEAD_JOB]);
    await actAs(db, ADMIN, async (tx) => {
      await tx.exec(
        `update feature_flags set enabled = true where key = 'send_problems_to_sentry'`,
      );
      await tx.exec(
        `update feature_flags set enabled = false where key = 'send_problems_to_sentry'`,
      );
    });
    const rows = (await logged()) as { actor_id: string; action: string }[];
    expect(rows.map(({ action }) => action)).toEqual([
      'user.list',
      'user.view',
      'user.block',
      'job.retry',
      'update',
      'update',
    ]);
    expect(rows.every(({ actor_id }) => actor_id === ADMIN.userId)).toBe(true);
    expect(JSON.stringify(rows)).not.toContain('bob@test');
  });

  it('says that a setting changed, without its value if not everyone may see it', async () => {
    await db.exec(`insert into app_settings (key, value) values ('test_hidden', '1')`);
    await actAs(db, ADMIN, (tx) =>
      tx.exec(`update app_settings set value = '2' where key = 'test_hidden'`),
    );
    expect(await logged()).toEqual([
      expect.objectContaining({ target_id: 'test_hidden', details: {} }),
    ]);
    await db.exec(`delete from app_settings where key = 'test_hidden'`);
  });

  it('says what a public setting was and what it became', async () => {
    await db.exec(
      `insert into app_settings (key, value, is_public) values ('test_limit', '1', true)`,
    );
    await actAs(db, ADMIN, (tx) =>
      tx.exec(`update app_settings set value = '2' where key = 'test_limit'`),
    );
    expect(await logged()).toEqual([expect.objectContaining({ details: { from: 1, to: 2 } })]);
    await expect(
      actAs(db, ADMIN, (tx) =>
        tx.query(
          `update app_settings set value = to_jsonb(repeat('x', 2000)) where key = 'test_limit'`,
        ),
      ),
    ).rejects.toThrow('app_settings_value_size');
    await db.exec(`delete from app_settings where key = 'test_limit'`);
  });

  it('is filtered by action and by day, both ends included', async () => {
    await db.query(
      `insert into audit_log (actor_id, action, target_type, created_at) values
         ($1, 'update', 'app_settings', '2026-01-01T23:59:59Z'),
         ($1, 'update', 'feature_flags', '2026-01-02T00:00:00Z'),
         (null, 'account.deleted', null, '2026-01-02T23:59:59Z'),
         ($1, 'update', 'feature_flags', '2026-01-03T00:00:00Z')`,
      [ADMIN.userId],
    );
    const onDay = await read(`from_day => '2026-01-02', until_day => '2026-01-02'`);
    expect(onDay.total).toBe(2);
    expect(onDay.entries.map(({ action, actor_email }) => [action, actor_email])).toEqual([
      ['account.deleted', null],
      ['update', 'admin@test.example.com'],
    ]);
    expect((await read(`'update', 'feature_flags'`)).total).toBe(2);
    expect((await read(`'account.deleted'`)).total).toBe(1);
    expect((await read(`from_day => '2026-01-03'`)).total).toBe(1);
    expect((await read('page => 2')).entries).toEqual([]);
  });

  it('cannot be changed by anyone, with the secret key of the server too', async () => {
    await db.query(`insert into audit_log (actor_id, action) values ($1, 'test')`, [ADMIN.userId]);
    for (const sql of [
      `insert into audit_log (action) values ('forged')`,
      `update audit_log set action = 'forged'`,
      'delete from audit_log',
      'truncate audit_log',
    ]) {
      await expect(
        actAs(db, ADMIN, (tx) => tx.query(sql)),
        sql,
      ).rejects.toThrow('permission denied');
      await expect(
        db.transaction(async (tx) => {
          await tx.exec('set local role service_role');
          await tx.query(sql);
        }),
        `server: ${sql}`,
      ).rejects.toThrow('permission denied');
    }
    expect(await logged()).toHaveLength(1);
  });
});

describe('background jobs', () => {
  interface Jobs {
    counts: Record<string, number>;
    jobs: Record<string, unknown>[];
  }
  it('are shown without what is inside them', async () => {
    const { counts, jobs } = await call<Jobs>(ADMIN, `public.admin_list_jobs('dead')`);
    expect(counts).toEqual({ queued: 0, running: 0, done: 0, dead: 1 });
    expect(jobs).toEqual([
      expect.objectContaining({
        id: DEAD_JOB,
        kind: 'test.work',
        attempts: 5,
        last_error: 'HTTP 500',
      }),
    ]);
    expect(JSON.stringify(jobs)).not.toContain('content');
    expect((await call<Jobs>(ADMIN, `public.admin_list_jobs('done')`)).jobs).toEqual([]);
  });

  it('go back to the queue once, however many times someone clicks', async () => {
    const retry = () => call<boolean>(ADMIN, 'public.admin_retry_job($1)', [DEAD_JOB]);
    expect([await retry(), await retry()]).toEqual([true, false]);
    const { rows } = await db.query(
      'select status, attempts, max_attempts, payload from private.jobs',
    );
    expect(rows).toEqual([
      { status: 'queued', attempts: 5, max_attempts: 8, payload: { private: 'content' } },
    ]);
    expect(await logged()).toHaveLength(1);
  });

  it.each(['queued', 'running', 'done'])('are left alone when they are %s', async (status) => {
    await db.query('update private.jobs set status = $1', [status]);
    expect(await call(ADMIN, 'public.admin_retry_job($1)', [DEAD_JOB])).toBe(false);
    expect((await db.query('select status from private.jobs')).rows).toEqual([{ status }]);
  });
});

describe('consent to measuring', () => {
  it('is off until the person says yes, and only they can change it', async () => {
    const consent = async () =>
      (await db.query('select usage_consent from user_settings where user_id = $1', [ALICE.userId]))
        .rows;
    expect(await consent()).toEqual([{ usage_consent: false }]);
    for (const person of [ADMIN, BOB]) {
      await actAs(db, person, (tx) => tx.exec('update user_settings set usage_consent = true'));
    }
    expect(await consent()).toEqual([{ usage_consent: false }]);
    await actAs(db, ALICE, (tx) => tx.exec('update user_settings set usage_consent = true'));
    expect(await consent()).toEqual([{ usage_consent: true }]);
  });

  it('is off for both services outside', async () => {
    const { rows } = await actAs(db, GUEST, (tx) =>
      tx.query(`select key, enabled from feature_flags where key like 'send_%' order by key`),
    );
    expect(rows).toEqual([
      { key: 'send_problems_to_sentry', enabled: false },
      { key: 'send_usage_to_posthog', enabled: false },
    ]);
  });
});
