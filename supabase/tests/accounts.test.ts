import { readFile } from 'node:fs/promises';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { actAs, createTestDatabase, type TestDatabase } from './database';
import { ALICE, BOB } from './people';

let db: TestDatabase;

beforeAll(async () => {
  db = await createTestDatabase();
  await db.query(
    `insert into auth.users (id, email, raw_user_meta_data) values
       ($1, 'alice@test.example.com', '{"locale": "en"}'), ($2, 'bob@test.example.com', '{"locale": "xx"}')`,
    [ALICE.userId, BOB.userId],
  );
}, 60_000);

afterAll(() => db.close());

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
