import { readFile } from 'node:fs/promises';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { actAs, createTestDatabase, type Person, type TestDatabase } from './database';
import { addAdmin, ADMIN, ALICE, BOB, GUEST } from './people';

let db: TestDatabase;

beforeAll(async () => {
  db = await createTestDatabase();
  await db.query(
    `insert into auth.users (id, email, raw_user_meta_data) values
       ($1, 'alice@test.example.com', '{"locale": "en"}'), ($2, 'bob@test.example.com', '{"locale": "xx"}')`,
    [ALICE.userId, BOB.userId],
  );
  await db.query(
    `insert into auth.sessions (id, user_id, aal) values ($1, $2, 'aal1'), ($3, $4, 'aal1')`,
    [ALICE.sessionId, ALICE.userId, BOB.sessionId, BOB.userId],
  );
}, 60_000);

afterAll(() => db.close());

/** What the sign-in server writes about every sign-in. It has no link to the person's row. */
const logSignIn = ({ userId }: Person, email: string) =>
  db.query(
    `insert into auth.audit_log_entries (id, payload, created_at, ip_address)
     values (gen_random_uuid(), $1, now(), '192.0.2.1')`,
    [JSON.stringify({ action: 'login', actor_id: userId, actor_username: email })],
  );

describe('a new user', () => {
  it('gets a profile and settings, in a language we support', async () => {
    const { rows } = await db.query(
      `select user_id, locale, push_enabled, email_enabled, display_name
       from user_settings join profiles using (user_id) where user_id in ($1, $2) order by locale`,
      [ALICE.userId, BOB.userId],
    );
    const defaults = { push_enabled: true, email_enabled: true, display_name: null };
    expect(rows).toEqual([
      { user_id: ALICE.userId, locale: 'en', ...defaults },
      { user_id: BOB.userId, locale: 'he', ...defaults },
    ]);
  });

  it('can change their own profile, settings and device name', async () => {
    const changed = await actAs(db, ALICE, async (tx) => {
      await tx.exec(
        `insert into devices (installation_id, platform) values (gen_random_uuid(), 'web')`,
      );
      return [
        await tx.query(`update profiles set display_name = 'Alice'`),
        await tx.query(
          `update user_settings set locale = 'he', push_enabled = false, email_enabled = false`,
        ),
        await tx.query(`update devices set name = 'Laptop'`),
      ];
    });
    expect(changed.map(({ affected }) => affected)).toEqual([1, 1, 1]);
  });

  it.each([
    [`update profiles set display_name = '  '`, 'profiles_display_name_check'],
    [`update profiles set display_name = repeat('x', 81)`, 'profiles_display_name_check'],
    [`update user_settings set locale = 'fr'`, 'user_settings_locale_check'],
    [
      `insert into devices (installation_id, platform) values (gen_random_uuid(), 'fridge')`,
      'devices_platform_check',
    ],
  ])('cannot save invalid data: %s', async (sql, constraint) => {
    await expect(actAs(db, ALICE, (tx) => tx.query(sql))).rejects.toThrow(constraint);
  });
});

describe('export', () => {
  interface Export {
    account: { id: string; email: string };
    items: { title: string }[];
    [part: string]: unknown;
  }
  const exportOf = (person: Person) =>
    actAs(db, person, async (tx) => {
      const { rows } = await tx.query<{ data: Export }>('select public.export_my_data() as data');
      return rows[0]?.data;
    });

  it('contains every table that holds something about the person', async () => {
    const { rows } = await db.query<{ name: string }>(
      `select distinct conrelid::regclass::text as name from pg_constraint
       where contype = 'f' and confrelid = 'auth.users'::regclass
         and connamespace = 'public'::regnamespace
         and has_any_column_privilege('authenticated', conrelid, 'SELECT')`,
    );
    const data = await exportOf(ALICE);
    if (!data) throw new Error('No export');
    // These parts come from the sign-in server and the storage, and not from a table of ours.
    // The files are tested in background.test.ts.
    const { account, sessions, sign_in_log: log, files, ...tables } = data;
    expect(account).toMatchObject({ id: ALICE.userId });
    expect([sessions, log]).toEqual([expect.any(Array), expect.any(Array)]);
    expect(files).toEqual([]);
    expect(Object.keys(tables).sort()).toEqual(
      rows.map(({ name }) => name.replace(/^public\./, '')).sort(),
    );
  });

  it('contains nothing of anyone else', async () => {
    await db.query(`insert into items (owner_id, title) values ($1, 'of Alice'), ($2, 'of Bob')`, [
      ALICE.userId,
      BOB.userId,
    ]);
    const data = await exportOf(ALICE);
    expect(data?.items.map(({ title }) => title)).toEqual(['of Alice']);
    expect(JSON.stringify(data)).not.toContain(BOB.userId);
  });

  it('contains nothing of anyone else for an admin, who may read more', async () => {
    await addAdmin(db);
    await db.query(`insert into user_roles (user_id, role) values ($1, 'admin')`, [BOB.userId]);
    await db.query(`insert into audit_log (actor_id, action) values ($1, 'of_alice')`, [
      ALICE.userId,
    ]);
    const data = await exportOf(ADMIN);
    await db.query('delete from user_roles where user_id = $1', [BOB.userId]);
    await db.query('delete from auth.users where id = $1', [ADMIN.userId]);
    expect(data).toMatchObject({ items: [], user_roles: [{ user_id: ADMIN.userId }] });
    expect(JSON.stringify(data)).not.toContain(ALICE.userId);
    expect(JSON.stringify(data)).not.toContain(BOB.userId);
  });

  it('contains where and when the person signed in, and not where others did', async () => {
    await db.query(
      `update auth.sessions set user_agent = 'Phone', ip = '192.0.2.1' where id = $1`,
      [ALICE.sessionId],
    );
    await logSignIn(ALICE, 'alice@test.example.com');
    await logSignIn(BOB, 'bob@test.example.com');
    expect(await exportOf(ALICE)).toMatchObject({
      sessions: [{ user_agent: 'Phone', ip: '192.0.2.1' }],
      sign_in_log: [{ action: 'login', ip: '192.0.2.1' }],
    });
  });

  it('is refused to a visitor, after signing out, and when the session ran out', async () => {
    await expect(exportOf(GUEST)).rejects.toThrow('permission denied');
    await expect(exportOf({ userId: ALICE.userId })).rejects.toThrow('not signed in');
    const endAt = (time: string | null) =>
      db.query('update auth.sessions set not_after = $2 where id = $1', [ALICE.sessionId, time]);
    await endAt('2020-01-01');
    await expect(exportOf(ALICE)).rejects.toThrow('not signed in');
    await endAt(null);
    expect(await exportOf(ALICE)).toBeDefined();
  });
});

describe('deleting an account', () => {
  const remove = (person: Person) =>
    actAs(db, person, (tx) => tx.query('select public.delete_my_account()'));
  const exists = async (person: Person) =>
    (await db.query('select 1 from auth.users where id = $1', [person.userId])).rows.length === 1;

  it('is refused to a visitor and after signing out', async () => {
    await expect(remove(GUEST)).rejects.toThrow('permission denied');
    await expect(remove({ userId: ALICE.userId })).rejects.toThrow('not signed in');
    await expect(remove({ userId: BOB.userId, sessionId: ALICE.sessionId })).rejects.toThrow(
      'not signed in',
    );
    expect([await exists(ALICE), await exists(BOB)]).toEqual([true, true]);
  });

  it('is refused to someone with a role, so an admin cannot erase their name from the log', async () => {
    await db.query(`insert into user_roles (user_id, role) values ($1, 'admin')`, [ALICE.userId]);
    await expect(remove(ALICE)).rejects.toThrow('an account with a role is not deleted');
    expect(await exists(ALICE)).toBe(true);
    await db.query('delete from user_roles where user_id = $1', [ALICE.userId]);
  });

  it('removes only the person who asked, and records it without saying who', async () => {
    const carol: Person = {
      userId: 'cccccccc-cccc-4ccc-8ccc-cccccccccccc',
      sessionId: '1ccccccc-cccc-4ccc-8ccc-cccccccccccc',
    };
    await db.query(`insert into auth.users (id, email) values ($1, 'carol@test.example.com')`, [
      carol.userId,
    ]);
    await db.query(`insert into auth.sessions (id, user_id, aal) values ($1, $2, 'aal1')`, [
      carol.sessionId,
      carol.userId,
    ]);
    await logSignIn(carol, 'carol@test.example.com');
    await logSignIn(BOB, 'bob@test.example.com');
    // The real local database may hold entries of other accounts.
    const before = await db.query<{ last: number }>(
      'select coalesce(max(id), 0)::int as last from audit_log',
    );
    await remove(carol);
    expect([await exists(carol), await exists(ALICE), await exists(BOB)]).toEqual([
      false,
      true,
      true,
    ]);
    const { rows } = await db.query(
      `select actor_id, target_id, details from audit_log
       where action = 'account.deleted' and id > $1`,
      [before.rows[0]?.last],
    );
    expect(rows).toEqual([{ actor_id: null, target_id: null, details: {} }]);
    // The log of the sign-in server holds addresses, and is not removed together with the user.
    const logged = async (email: string) =>
      (
        await db.query(
          `select 1 from auth.audit_log_entries where payload ->> 'actor_username' = $1`,
          [email],
        )
      ).rows.length > 0;
    expect(await logged('carol@test.example.com')).toBe(false);
    expect(await logged('bob@test.example.com')).toBe(true);
  });
});

describe('passwords', () => {
  it('are never stored, so nobody can plant one before the owner of the mailbox signs up', async () => {
    const stored = async () =>
      (
        await db.query<{ encrypted_password: string }>(
          'select encrypted_password from auth.users where id = $1',
          [ALICE.userId],
        )
      ).rows[0]?.encrypted_password;
    await db.query(`update auth.users set encrypted_password = 'hash' where id = $1`, [
      ALICE.userId,
    ]);
    expect(await stored()).toBe('');
  });
});

describe('the admin role', () => {
  const grant = () => db.query(`select private.grant_admin('Alice@test.example.com')`);
  const roles = async () =>
    (await db.query('select role from user_roles where user_id = $1', [ALICE.userId])).rows;

  it('is refused until the account has a second step', async () => {
    await expect(grant()).rejects.toThrow('second step');
    await expect(db.query(`select private.grant_admin('nobody@test.example.com')`)).rejects.toThrow(
      'No account',
    );
    expect(await roles()).toEqual([]);
  });

  it('is given and taken on the server', async () => {
    await db.query(
      `insert into auth.mfa_factors (id, user_id, factor_type, status, created_at, updated_at)
       values ($1, $1, 'totp', 'verified', now(), now())`,
      [ALICE.userId],
    );
    await grant();
    // A second step that was replaced later does not count, until the role is given again.
    await db.query(
      `update user_roles set granted_at = now() - interval '1 day' where user_id = $1`,
      [ALICE.userId],
    );
    await grant();
    expect(await roles()).toEqual([{ role: 'admin' }]);
    const { rows } = await db.query(
      `select granted_at > now() - interval '1 hour' as is_new from user_roles where user_id = $1`,
      [ALICE.userId],
    );
    expect(rows).toEqual([{ is_new: true }]);
    await db.query(`select private.revoke_admin('alice@test.example.com')`);
    expect(await roles()).toEqual([]);
    await db.query('delete from audit_log');
  });

  it.each(['grant_admin', 'revoke_admin'])('cannot be reached by a user: %s', async (name) => {
    await expect(
      actAs(db, ALICE, (tx) => tx.query(`select private.${name}('alice@test.example.com')`)),
    ).rejects.toThrow('permission denied');
  });
});

it('keeps Google and Apple sign-in switched off', async () => {
  const { rows } = await actAs(db, GUEST, (tx) =>
    tx.query(`select key, enabled from feature_flags where key like 'sign_in_%' order by key`),
  );
  expect(rows).toEqual([
    { key: 'sign_in_apple', enabled: false },
    { key: 'sign_in_google', enabled: false },
  ]);
});

describe('a deleted user', () => {
  it('leaves nothing behind when the account is deleted, except a log without a name', async () => {
    await db.query(`insert into audit_log (actor_id, action) values ($1, 'before_delete')`, [
      BOB.userId,
    ]);
    await db.query('delete from auth.users where id = $1', [BOB.userId]);
    for (const table of ['profiles', 'user_settings', 'devices', 'user_roles']) {
      const { rows } = await db.query(`select 1 from ${table} where user_id = $1`, [BOB.userId]);
      expect(rows, table).toEqual([]);
    }
    expect(
      (await db.query(`select actor_id from audit_log where action = 'before_delete'`)).rows,
    ).toEqual([{ actor_id: null }]);
  });
});

describe('the audit log', () => {
  it('records every change of a role', async () => {
    await db.query(`insert into user_roles (user_id, role) values ($1, 'admin')`, [ALICE.userId]);
    await db.query('delete from user_roles where user_id = $1', [ALICE.userId]);
    const { rows } = await db.query(
      `select action, target_id, details from audit_log where target_type = 'user_roles' and target_id = $1 order by id`,
      [ALICE.userId],
    );
    expect(rows).toEqual([
      { action: 'insert', target_id: ALICE.userId, details: { role: 'admin' } },
      { action: 'delete', target_id: ALICE.userId, details: { role: 'admin' } },
    ]);
  });
});

describe('sample data', () => {
  const load = async () => db.exec(await readFile(new URL('../seed.sql', import.meta.url), 'utf8'));

  it('refuses to load next to real users', async () => {
    for (const email of ['someone@real.test', 'someone@real-example.com']) {
      await db.query('update auth.users set email = $2 where id = $1', [ALICE.userId, email]);
      await expect(load(), email).rejects.toThrow('local development only');
    }
    await db.query(`update auth.users set email = 'alice@test.example.com' where id = $1`, [
      ALICE.userId,
    ]);
  });

  it('fills everything that the sign-in server reads', async () => {
    await load();
    const { rows } = await db.query(
      `select 1 from auth.users where id::text like '10000000-%' and (created_at is null
         or updated_at is null or confirmation_token is null or recovery_token is null
         or email_change_token_new is null or email_change is null)`,
    );
    expect(rows).toEqual([]);
  });

  it('loads twice without duplicates, and nobody becomes an admin by it', async () => {
    await load();
    await load();
    const { rows } = await db.query(
      `select email, count(items.id)::int as items from auth.users
       left join items on owner_id = users.id where users.id::text like '10000000-%'
       group by email order by email`,
    );
    expect(rows).toEqual([
      { email: 'admin@example.com', items: 0 },
      { email: 'user-a@example.com', items: 2 },
      { email: 'user-b@example.com', items: 1 },
    ]);
    expect(
      (
        await db.query(
          `select 1 from auth.mfa_factors join auth.users u on u.id = user_id where email = 'admin@example.com'`,
        )
      ).rows,
    ).toEqual([]);
  });
});
