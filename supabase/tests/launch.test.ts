import { fitsSetting, MAX_FILES, MAX_TOTAL_BYTES } from '@repo/shared';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { actAs, createTestDatabase, type Person, type TestDatabase } from './database';
import { addPeople, ADMIN, ALICE, BOB, GUEST } from './people';

let db: TestDatabase;
beforeAll(async () => {
  db = await createTestDatabase();
  await addPeople(db);
}, 60_000);
afterAll(() => db.close());

const as = (person: Person, sql: string, params: unknown[] = []) =>
  actAs(db, person, async (tx) => {
    // The Storage API sets these. Without the first, the real table refuses every delete.
    await tx.exec(`set local storage.allow_delete_query = 'true'`);
    await tx.exec(`set local storage.operation = 'storage.object.upload'`);
    return tx.query(sql, params);
  });

describe('what one person may store', () => {
  beforeEach(() =>
    db.exec(`
      set storage.allow_delete_query = 'true';
      delete from storage.objects
      where bucket_id = 'user-files' and split_part(name, '/', 1) in ('${ALICE.userId}', '${BOB.userId}');
    `),
  );

  /** Puts files there with the rights of the owner of the database, like the storage server does. */
  const store = (person: Person, count: number, size: number, from = 0) =>
    db.query(
      `insert into storage.objects (bucket_id, name, metadata)
       select 'user-files', $1 || '/' || n || '.png', jsonb_build_object('size', $2::bigint)
       from generate_series($3::int + 1, $3::int + $4::int) n`,
      [person.userId, size, from, count],
    );
  const upload = (person: Person, name = 'one-more.png') =>
    as(person, `insert into storage.objects (bucket_id, name) values ('user-files', $1)`, [
      `${person.userId}/${name}`,
    ]);

  it('ends after the last file, and one that was deleted makes room', async () => {
    await store(ALICE, MAX_FILES - 1, 10);
    await upload(ALICE);
    await expect(upload(ALICE, 'too-many.png')).rejects.toThrow('too many files');
    // Not even for the storage server itself, so there is no way around it.
    await expect(store(ALICE, 1, 10, 500)).rejects.toThrow('too many files');
    await as(ALICE, 'delete from storage.objects where name = $1', [
      `${ALICE.userId}/one-more.png`,
    ]);
    await upload(ALICE, 'too-many.png');
  });

  it('ends at the last byte', async () => {
    await store(ALICE, 1, MAX_TOTAL_BYTES - 10);
    await expect(store(ALICE, 1, 11, 1)).rejects.toThrow('storage is full');
    await store(ALICE, 1, 10, 1);
    await expect(upload(ALICE)).rejects.toThrow('storage is full');
  });

  it('counts the real size, which is known only after the file arrived', async () => {
    await store(ALICE, 1, MAX_TOTAL_BYTES - 10);
    await upload(ALICE);
    const arrives = (size: number) =>
      db.query(`update storage.objects set metadata = $2 where name = $1`, [
        `${ALICE.userId}/one-more.png`,
        { size },
      ]);
    await expect(arrives(11)).rejects.toThrow('storage is full');
    await arrives(10);
  });

  it('lets a full person write the same file again, if it is not larger', async () => {
    await store(ALICE, MAX_FILES, 10);
    const { affected } = await db.query(
      'update storage.objects set metadata = $2 where name = $1',
      [`${ALICE.userId}/1.png`, { size: 5 }],
    );
    expect(affected).toBe(1);
  });

  it('is counted for each person alone', async () => {
    await store(ALICE, MAX_FILES, 10);
    await upload(BOB);
    const use = async (person: Person) =>
      (await as(person, 'select public.my_file_use() as use')).rows;
    expect(await use(ALICE)).toEqual([{ use: { files: MAX_FILES, bytes: MAX_FILES * 10 } }]);
    expect(await use(BOB)).toEqual([{ use: { files: 1, bytes: 0 } }]);
    // An admin sees their own use and not that of others.
    expect(await use(ADMIN)).toEqual([{ use: { files: 0, bytes: 0 } }]);
    await expect(use(GUEST)).rejects.toThrow('permission denied');
  });

  it('is not limited in another bucket, where another rule decides', async () => {
    await db.query(`insert into storage.buckets (id, name) values ('server', 'server')`);
    await db.query(
      `insert into storage.objects (bucket_id, name, metadata)
       select 'server', 'folder/' || n, '{"size": 1}' from generate_series(1, $1) n`,
      [MAX_FILES + 1],
    );
    await db.query(`delete from storage.objects where bucket_id = 'server'`);
  });
});

describe('what every phone follows', () => {
  const KEYS = ['minimum_app_version', 'app_store_url', 'play_store_url'];

  it('is read before sign-in, and starts without closing anything', async () => {
    const { rows } = await as(
      GUEST,
      'select key, value from app_settings where key = any ($1) order by key',
      [KEYS],
    );
    expect(rows).toEqual([
      { key: 'app_store_url', value: '' },
      { key: 'minimum_app_version', value: '0.0.0' },
      { key: 'play_store_url', value: '' },
    ]);
    const { rows: flags } = await as(
      GUEST,
      `select enabled from feature_flags where key = 'maintenance'`,
    );
    expect(flags).toEqual([{ enabled: false }]);
  });

  it('is changed only by an admin', async () => {
    for (const person of [GUEST, ALICE]) {
      const close = as(
        person,
        `update feature_flags set enabled = true where key = 'maintenance' returning key`,
      );
      if (person === GUEST) await expect(close).rejects.toThrow('permission denied');
      else expect((await close).rows).toEqual([]);
    }
    const { rows } = await as(
      ADMIN,
      `update feature_flags set enabled = true where key = 'maintenance' returning key`,
    );
    expect(rows).toEqual([{ key: 'maintenance' }]);
  });

  // The same answers from the rule of the dashboard and from the rule of the database.
  it.each(
    [
      ...['', '1.2.0', '1.2', '1.2.0-beta', '1.2.0\n', '12345.0.0', 5],
      ...['https://apps.apple.com/us/app/name/id123', 'https://apps.apple.com.example.com/a'],
      ...['http://apps.apple.com/app/id1', 'javascript:alert(1)', 'https://apps.apple.com/'],
      ...['https://play.google.com/store/apps/details?id=a.b', 'https://play.google.com/a'],
      ...['https://play.google.com/store/apps/details?id=a b', 'https://apps.apple.com/a@evil.com'],
    ].flatMap((value) => KEYS.map((key) => [key, value] as const)),
  )('%s accepts %j only when both rules do', async (key, value) => {
    const change = as(ADMIN, 'update app_settings set value = $2::jsonb where key = $1', [
      key,
      JSON.stringify(value),
    ]);
    if (fitsSetting(key, value)) expect((await change).affected).toBe(1);
    else await expect(change).rejects.toThrow('app_settings_known_format');
  });
});
