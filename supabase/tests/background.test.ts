import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { actAs, createTestDatabase, type Person, type TestDatabase } from './database';
import { addPeople, ADMIN, ALICE, BOB, GUEST } from './people';

let db: TestDatabase;

beforeAll(async () => {
  db = await createTestDatabase();
  await addPeople(db);
  await db.query(
    `insert into storage.objects (bucket_id, name) values ('user-files', $1 || '/private.png')`,
    [BOB.userId],
  );
}, 60_000);

afterAll(() => db.close());

const refused = /permission denied|row-level security|not signed in/;
const as = (
  person: Person,
  sql: string,
  params: unknown[] = [],
  operation = 'storage.object.upload',
) =>
  actAs(db, person, async (tx) => {
    // The Storage API sets these. Without the first, the real table refuses every delete.
    await tx.exec(`set local storage.allow_delete_query = 'true'`);
    await tx.query(`select set_config('storage.operation', $1, true)`, [operation]);
    return tx.query(sql, params);
  });

describe('the tables of the server', () => {
  it('are closed to visitors, users and admins', async () => {
    const { rows } = await db.query<{ name: string }>(
      `select relname as name from pg_class where relnamespace = 'private'::regnamespace and relkind = 'r'`,
    );
    expect(rows.map(({ name }) => name).sort()).toEqual(['deliveries', 'job_schedules', 'jobs']);
    for (const { name } of rows) {
      for (const person of [GUEST, ALICE, ADMIN]) {
        for (const sql of [
          `select 1 from private.${name}`,
          `delete from private.${name}`,
          `insert into private.${name} default values`,
          `truncate private.${name}`,
        ]) {
          await expect(as(person, sql), sql).rejects.toThrow('permission denied');
        }
      }
    }
  });

  it.each([
    `select enqueue_job('email.send', '{}', 'mine')`,
    'select claim_jobs(1)',
    'select finish_job(gen_random_uuid(), gen_random_uuid())',
    `select fail_job(gen_random_uuid(), gen_random_uuid(), 'x', true)`,
    `select begin_delivery(gen_random_uuid(), 'x', true)`,
    `select end_delivery(gen_random_uuid(), 'x', 'sent')`,
    'select open_deliveries(gen_random_uuid())',
    'select delete_old_jobs()',
    `select push_targets('${BOB.userId}')`,
    `select forget_push_token('x')`,
    `select email_target('${BOB.userId}')`,
  ])('are not reached by calling: %s', async (sql) => {
    for (const person of [GUEST, ALICE, ADMIN]) {
      await expect(as(person, sql)).rejects.toThrow('permission denied');
    }
  });
});

it('a worker takes one job, however the database chooses to look for it', async () => {
  const undo = new Error('undo');
  let taken: unknown;
  await db
    .transaction(async (tx) => {
      await tx.query(
        `insert into private.jobs (kind, idempotency_key)
         select 'test.many', 'many-' || n from generate_series(1, 12) n`,
      );
      // The way it is chosen depends on how much the database knows about the table.
      for (const way of ['hashjoin', 'mergejoin', 'hashagg', 'sort', 'material', 'memoize']) {
        await tx.query(`set local enable_${way} = off`);
      }
      taken = (await tx.query('select id from claim_jobs(1)')).rows.length;
      throw undo;
    })
    .catch((error: unknown) => {
      if (error !== undo) throw error;
    });
  expect(taken).toBe(1);
});

describe('notifications', () => {
  const PHONE = '30000000-0000-4000-8000-000000000001';
  const TOKEN = 'ExponentPushToken[abc-123_X]';
  const register = (person: Person, token = TOKEN) =>
    as(person, 'select register_device($1, $2, $3)', [PHONE, 'ios', token]);
  const targets = async ({ userId }: Person) =>
    (await db.query('select push_token from push_targets($1)', [userId])).rows;

  it('go to the phones where the person is signed in', async () => {
    await register(ALICE);
    await register(ALICE);
    expect(await targets(ALICE)).toEqual([{ push_token: TOKEN }]);
    expect(await targets(BOB)).toEqual([]);
  });

  it('follow the phone when someone else signs in on it', async () => {
    await register(ALICE);
    await register(BOB);
    expect([await targets(ALICE), await targets(BOB)]).toEqual([[], [{ push_token: TOKEN }]]);
  });

  it.each([
    [
      'the person turned them off',
      'update user_settings set push_enabled = false where user_id = $1',
    ],
    ['the person signed out', 'delete from auth.sessions where user_id = $1'],
    ['the session ran out', `update auth.sessions set not_after = '2020-01-01' where user_id = $1`],
    ['the person was blocked', `update auth.users set banned_until = 'infinity' where id = $1`],
    ['the person was deleted', 'update auth.users set deleted_at = now() where id = $1'],
  ])('stop when %s', async (_name, change) => {
    await register(BOB);
    const undo = new Error('undo');
    let after: unknown;
    await db
      .transaction(async (tx) => {
        await tx.query(change, [BOB.userId]);
        after = (await tx.query('select 1 from push_targets($1)', [BOB.userId])).rows;
        throw undo;
      })
      .catch((error: unknown) => {
        if (error !== undo) throw error;
      });
    expect(after).toEqual([]);
    expect(await targets(BOB)).toHaveLength(1);
  });

  it('come back when the person signs in again on the same phone', async () => {
    await register(BOB);
    const again = { userId: BOB.userId, sessionId: '2bbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb' };
    const addSession = ({ sessionId, userId }: Person) =>
      db.query(`insert into auth.sessions (id, user_id, aal) values ($1, $2, 'aal1')`, [
        sessionId,
        userId,
      ]);
    await db.query('delete from auth.sessions where id = $1', [BOB.sessionId]);
    expect(await targets(BOB)).toEqual([]);
    await addSession(again);
    await register(again);
    expect(await targets(BOB)).toEqual([{ push_token: TOKEN }]);
    await addSession(BOB);
  });

  it('never have one address for two accounts', async () => {
    const add = (person: Person) =>
      db.query(
        `insert into devices (user_id, installation_id, platform, push_token)
         values ($1, gen_random_uuid(), 'ios', 'ExponentPushToken[same]')`,
        [person.userId],
      );
    await add(ALICE);
    await expect(add(BOB)).rejects.toThrow('devices_push_token_key');
  });

  it('refuse a strange address, a visitor and a closed session', async () => {
    await expect(register(ALICE, 'https://example.com')).rejects.toThrow(
      'devices_push_token_check',
    );
    await expect(register(GUEST)).rejects.toThrow(refused);
    await expect(register({ userId: ALICE.userId, sessionId: BOB.sessionId })).rejects.toThrow(
      refused,
    );
  });

  it('cannot be pointed somewhere by writing the table directly', async () => {
    await register(BOB);
    for (const column of ['push_token', 'session_id']) {
      await expect(as(ALICE, `update devices set ${column} = null`)).rejects.toThrow(refused);
    }
  });
});

describe('mail', () => {
  const address = async () =>
    (await db.query('select email from email_target($1)', [BOB.userId])).rows;

  it.each([
    ['was blocked', `banned_until = 'infinity'`, 'banned_until = null'],
    ['was deleted', 'deleted_at = now()', 'deleted_at = null'],
    ['did not confirm the address', 'email_confirmed_at = null', 'email_confirmed_at = now()'],
  ])('is not sent to a person who %s', async (_name, change, back) => {
    const update = (what: string) =>
      db.query(`update auth.users set ${what} where id = $1`, [BOB.userId]);
    await update('email_confirmed_at = now()');
    expect(await address()).toEqual([{ email: 'bob@test.example.com' }]);
    await update(change);
    expect(await address()).toEqual([]);
    await update(back);
  });
});

describe('files', () => {
  const add = (person: Person, name: string, bucket = 'user-files') =>
    as(person, 'insert into storage.objects (bucket_id, name) values ($1, $2)', [bucket, name]);
  const mine = `${ALICE.userId}/photo.png`;

  it('are added, read and removed by their owner', async () => {
    await add(ALICE, mine);
    expect((await as(ALICE, 'select name from storage.objects')).rows).toEqual([{ name: mine }]);
    expect((await as(ALICE, 'delete from storage.objects')).affected).toBe(1);
  });

  it('are closed to everyone else, also to an admin', async () => {
    const path = `${BOB.userId}/private.png`;
    for (const person of [GUEST, ALICE, ADMIN, { ...BOB, sessionId: ALICE.sessionId }]) {
      const read = await as(person, 'select 1 from storage.objects where name = $1', [path]);
      expect(read.rows).toEqual([]);
      expect((await as(person, 'delete from storage.objects')).affected).toBe(0);
      expect((await as(person, `update storage.objects set name = 'x'`)).affected).toBe(0);
      await expect(add(person, `${BOB.userId}/planted.png`)).rejects.toThrow(refused);
    }
    expect(
      (await db.query('select 1 from storage.objects where name = $1', [path])).rows,
    ).toHaveLength(1);
  });

  it.each([
    ['the main folder', 'photo.png'],
    ['a folder inside', `${ALICE.userId}/more/photo.png`],
    ['a path that climbs out', `${ALICE.userId}/../${BOB.userId}/photo.png`],
    ['a name that asks for another file', `${ALICE.userId}/photo.png?x`],
    ['a name with a part after a hash', `${ALICE.userId}/photo.png#x`],
    ['a name that is written in code', `${ALICE.userId}/photo%2Epng`],
    ['a name without a kind', `${ALICE.userId}/photo`],
    ['a second line', `${ALICE.userId}/photo.png\n`],
  ])('are refused in %s', async (_name, path) => {
    await expect(add(ALICE, path)).rejects.toThrow(refused);
  });

  // The rules are checked when a link is made, and not when it is used, perhaps after signing out.
  it.each([
    'storage.object.sign_upload_url',
    'storage.tus.upload.create',
    'storage.s3.upload',
    'storage.object.copy',
    '',
  ])('are added only by a direct upload, and not by "%s"', async (operation) => {
    await expect(
      as(
        ALICE,
        'insert into storage.objects (bucket_id, name) values ($1, $2)',
        ['user-files', `${ALICE.userId}/link.png`],
        operation,
      ),
    ).rejects.toThrow(refused);
  });

  it('are closed in every other bucket, until someone writes rules for it', async () => {
    await db.query(`insert into storage.buckets (id, name) values ('other', 'other')`);
    const path = `${ALICE.userId}/other.png`;
    await db.query(`insert into storage.objects (bucket_id, name) values ('other', $1)`, [path]);
    await expect(add(ALICE, `${ALICE.userId}/new.png`, 'other')).rejects.toThrow(refused);
    const inOther = `from storage.objects where bucket_id = 'other'`;
    expect((await as(ALICE, `select 1 ${inOther}`)).rows).toEqual([]);
    // Without a condition, because a condition also needs the right to read. Alice has no other file now.
    expect((await as(ALICE, 'delete from storage.objects')).affected).toBe(0);
  });

  it('are checked again when the content is replaced', async () => {
    const path = `${BOB.userId}/private.png`;
    const checks = async () =>
      (
        await db.query(
          `select user_id from private.jobs where kind = 'files.check' and payload ->> 'path' = $1`,
          [path],
        )
      ).rows;
    expect(await checks()).toEqual([{ user_id: BOB.userId }]);
    await db.query(`update storage.objects set version = 'second' where name = $1`, [path]);
    expect(await checks()).toHaveLength(2);
  });

  it('are removed when they arrive after the account was deleted', async () => {
    const nobody = 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee';
    await db.query(`insert into storage.objects (bucket_id, name) values ('user-files', $1)`, [
      `${nobody}/late.png`,
    ]);
    const { rows } = await db.query(
      `select kind, payload from private.jobs where payload::text like '%' || $1 || '%'`,
      [nobody],
    );
    expect(rows).toEqual([{ kind: 'files.delete', payload: { folder: nobody } }]);
  });

  it('cannot be changed after they were checked', async () => {
    await add(ALICE, mine);
    expect((await as(ALICE, `update storage.objects set metadata = '{}'`)).affected).toBe(0);
  });

  it('are part of the data that a person exports, and only their own', async () => {
    const { rows } = await as(ALICE, 'select export_my_data() -> $1 as files', ['files']);
    expect(rows).toEqual([{ files: [expect.objectContaining({ name: mine })] }]);
  });

  it('have the same limits in the database and in the app', async () => {
    const { rows } = await db.query(
      `select public, file_size_limit::int as size, allowed_mime_types as types
       from storage.buckets where id = 'user-files'`,
    );
    expect(rows).toEqual([
      {
        public: false,
        size: 5 * 1024 * 1024,
        types: ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'],
      },
    ]);
  });

  it('are checked after they arrive, and deleted after the account is deleted', async () => {
    const jobs = async (kind: string) =>
      (
        await db.query(
          `select payload, max_attempts from private.jobs
           where kind = $1 and payload::text like '%' || $2 || '%'`,
          [kind, ALICE.userId],
        )
      ).rows;
    expect(await jobs('files.check')).toContainEqual({ payload: { path: mine }, max_attempts: 5 });
    await db.query('delete from auth.users where id = $1', [ALICE.userId]);
    expect(await jobs('files.delete')).toEqual([
      // About half a day of attempts. Nobody is left to notice that the files stayed.
      { payload: { folder: ALICE.userId }, max_attempts: 20 },
    ]);
  });
});
