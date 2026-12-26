/**
 * Rules that could be removed without any other test noticing.
 * Found by breaking the rules one by one: see docs/security-review.md.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { actAs, createTestDatabase, type Queries, type TestDatabase } from './database';
import { addPeople, ADMIN, ALICE, BOB } from './people';

let db: TestDatabase;
beforeAll(async () => {
  db = await createTestDatabase();
  await addPeople(db);
}, 60_000);
afterAll(() => db.close());

/** Runs as the owner of the database, and leaves nothing behind. */
const undone = async (run: (tx: Queries) => Promise<void>) => {
  const undo = new Error('undo');
  await db
    .transaction(async (tx) => {
      await run(tx);
      throw undo;
    })
    .catch((error: unknown) => {
      if (error !== undo) throw error;
    });
};

describe('columns', () => {
  it('a signed-in person may write these only, so dates and owners cannot be made up', async () => {
    const { rows } = await db.query<{ access: string }>(`
      select format('%s.%s %s', c.relname, a.attname, p.privilege) as access
      from pg_class c
      join pg_attribute a on a.attrelid = c.oid and a.attnum > 0 and not a.attisdropped
      cross join (values ('INSERT'), ('UPDATE')) p (privilege)
      where c.relnamespace = 'public'::regnamespace
        and c.relkind in ('r', 'p')
        and has_column_privilege('authenticated', c.oid, a.attnum, p.privilege)
    `);
    expect(rows.map(({ access }) => access).sort()).toEqual([
      'app_settings.value UPDATE',
      'devices.installation_id INSERT',
      'devices.name INSERT',
      'devices.name UPDATE',
      'devices.platform INSERT',
      'feature_flags.enabled UPDATE',
      'items.id INSERT',
      'items.title INSERT',
      'items.title UPDATE',
      'profiles.display_name UPDATE',
      'user_settings.email_enabled UPDATE',
      'user_settings.locale UPDATE',
      'user_settings.push_enabled UPDATE',
      'user_settings.usage_consent UPDATE',
    ]);
  });
});

describe('admin role', () => {
  it('writes to the log when an existing role changes', () =>
    undone(async (tx) => {
      const lines = () =>
        tx.query(`select 1 from audit_log where target_type = 'user_roles' and action = 'update'`);
      const before = (await lines()).rows.length;
      await tx.query(`update user_roles set granted_at = now() where user_id = $1`, [ADMIN.userId]);
      expect((await lines()).rows).toHaveLength(before + 1);
    }));

  it('is not given while the second step was not confirmed', () =>
    undone(async (tx) => {
      await tx.query(
        `insert into auth.mfa_factors (id, user_id, factor_type, status, created_at, updated_at)
         values (gen_random_uuid(), $1, 'totp', 'unverified', now(), now())`,
        [ALICE.userId],
      );
      await expect(
        tx.query(`select private.grant_admin((select email::text from auth.users where id = $1))`, [
          ALICE.userId,
        ]),
      ).rejects.toThrow('second step');
    }));

  it('releases an account only without a reason to block', async () => {
    await expect(
      actAs(db, ADMIN, (tx) =>
        tx.query(`select admin_set_blocked($1, false, 'spam')`, [BOB.userId]),
      ),
    ).rejects.toThrow('unknown reason');
  });
});

describe('sign-up', () => {
  it('never keeps a password that was sent with it', () =>
    undone(async (tx) => {
      const { rows } = await tx.query(
        `insert into auth.users (id, email, encrypted_password)
         values (gen_random_uuid(), 'planted@test.example.com', 'hash')
         returning encrypted_password as password`,
      );
      expect(rows).toEqual([{ password: '' }]);
    }));
});

describe('limit on files', () => {
  const fill = (tx: Queries, bucket: string) =>
    tx.query(
      `insert into storage.objects (bucket_id, name, metadata)
       select $1, $2 || '/' || n || '.png', '{"size": 1}' from generate_series(1, 100) n`,
      [bucket, ALICE.userId],
    );
  const add = (tx: Queries, name: string) =>
    tx.query(`insert into storage.objects (bucket_id, name) values ('user-files', $1)`, [name]);

  // One connection cannot show the race itself: e2e/stack does, with uploads at the same moment.
  it('holds a lock, so uploads of one person wait for each other', () =>
    undone(async (tx) => {
      await add(tx, `${ALICE.userId}/a.png`);
      const { rows } = await tx.query(
        `select 1 from pg_locks where locktype = 'advisory' and pid = pg_backend_pid()`,
      );
      expect(rows).toHaveLength(1);
    }));

  it('does not count files of another bucket', () =>
    undone(async (tx) => {
      await tx.query(`insert into storage.buckets (id, name) values ('server', 'server')`);
      await fill(tx, 'server');
      await add(tx, `${ALICE.userId}/a.png`);
    }));

  it('counts a file that is moved into a full folder', () =>
    undone(async (tx) => {
      await fill(tx, 'user-files');
      await add(tx, `${BOB.userId}/a.png`);
      await expect(
        tx.query(`update storage.objects set name = $1 where name = $2`, [
          `${ALICE.userId}/moved.png`,
          `${BOB.userId}/a.png`,
        ]),
      ).rejects.toThrow('too many files');
    }));
});

describe('settings of the gate', () => {
  it.each([
    ['minimum_app_version', null],
    ['app_store_url', 'https://appsxapple.com/a'],
    ['play_store_url', 'https://playxgoogle.com/store/apps/details?id=a.b'],
  ])('%s refuses %j, even from an admin', async (key, value) => {
    await expect(
      actAs(db, ADMIN, (tx) =>
        tx.query('update app_settings set value = $2::jsonb where key = $1', [
          key,
          JSON.stringify(value),
        ]),
      ),
    ).rejects.toThrow('known_format');
  });
});

describe('jobs', () => {
  it('are finished only by the worker that holds them', () =>
    undone(async (tx) => {
      await tx.query(
        `insert into private.jobs (id, kind, idempotency_key, status, lease)
         values ($1, 'test.x', 'lease', 'running', gen_random_uuid())`,
        [ALICE.userId],
      );
      const { rows } = await tx.query('select finish_job($1, gen_random_uuid()) as done', [
        ALICE.userId,
      ]);
      expect(rows).toEqual([{ done: false }]);
    }));
});
