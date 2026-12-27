import { ITEM_PAGE_MAX, ITEM_PAGE_SIZE, MAX_DEVICES, MAX_ITEMS } from '@repo/shared';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { actAs, createTestDatabase, type Person, type TestDatabase } from './database';
import { addPeople, ADMIN, ALICE, BOB, GUEST } from './people';

// How many of each a person may have, and lists that arrive in parts. Requests that arrive together are
// tested on the real database, in e2e/stack/web-background.spec.ts.

let db: TestDatabase;

beforeAll(async () => {
  db = await createTestDatabase();
  await addPeople(db);
}, 60_000);
afterAll(() => db.close());
beforeEach(() => db.exec('delete from public.items; delete from public.devices'));

const as = (person: Person, sql: string, params: unknown[] = []) =>
  actAs(db, person, (tx) => tx.query(sql, params));
const count = async (table: 'items' | 'devices', person: Person) =>
  (
    await db.query<{ count: number }>(
      `select count(*)::int from ${table} where ${table === 'items' ? 'owner_id' : 'user_id'} = $1`,
      [person.userId],
    )
  ).rows[0]?.count;

describe('the number of items', () => {
  const fill = (person: Person, many: number) =>
    as(person, `insert into items (title) select 'Item ' || n from generate_series(1, $1::int) n`, [
      many,
    ]);

  it('stops at the limit, for each person alone', async () => {
    await fill(ALICE, MAX_ITEMS - 1);
    await fill(ALICE, 1);
    await expect(fill(ALICE, 1)).rejects.toThrow('too many items');
    await fill(BOB, 1);
    expect([await count('items', ALICE), await count('items', BOB)]).toEqual([MAX_ITEMS, 1]);
    await as(ALICE, `delete from items where title = 'Item 7'`);
    await fill(ALICE, 1);
  });

  it('is not passed by many in one request', async () => {
    await expect(fill(ALICE, MAX_ITEMS + 1)).rejects.toThrow('too many items');
    expect(await count('items', ALICE)).toBe(0);
  });

  it('does not turn saving again into another problem', async () => {
    await fill(ALICE, MAX_ITEMS);
    await expect(
      as(ALICE, `insert into items (id, title) select id, 'again' from items limit 1`),
    ).rejects.toThrow('duplicate key');
  });
});

describe('the number of devices', () => {
  const id = (n: number) => `40000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
  const register = (person: Person, n: number) =>
    as(person, 'select register_device($1, $2, $3)', [
      id(n),
      'ios',
      `ExponentPushToken[${person.userId?.slice(0, 4)}-${n}]`,
    ]);
  const fill = (person: Person, many: number) =>
    as(
      person,
      `insert into devices (installation_id, platform)
       select ('40000000-0000-4000-8000-' || lpad(n::text, 12, '0'))::uuid, 'ios'
       from generate_series(1, $1::int) n`,
      [many],
    );

  it('stops at the limit, for each person alone', async () => {
    await fill(ALICE, MAX_DEVICES);
    await fill(BOB, 1);
    await expect(
      as(ALICE, `insert into devices (installation_id, platform) values ($1, 'ios')`, [id(99)]),
    ).rejects.toThrow('too many devices');
    expect([await count('devices', ALICE), await count('devices', BOB)]).toEqual([MAX_DEVICES, 1]);
  });

  it('lets a new phone take the place of the one that was not used for the longest time', async () => {
    await fill(ALICE, MAX_DEVICES);
    await fill(BOB, MAX_DEVICES);
    await db.query(
      `update devices set last_seen_at = now() - interval '1 year' where installation_id = $1`,
      [id(7)],
    );
    await register(ALICE, 99);
    const { rows } = await db.query<{ installation_id: string }>(
      'select installation_id from devices where user_id = $1 and installation_id = any ($2)',
      [ALICE.userId, [id(7), id(99)]],
    );
    expect(rows).toEqual([{ installation_id: id(99) }]);
    expect([await count('devices', ALICE), await count('devices', BOB)]).toEqual([
      MAX_DEVICES,
      MAX_DEVICES,
    ]);
  });

  it('keeps every phone when one that is known registers again', async () => {
    await fill(ALICE, MAX_DEVICES);
    await register(ALICE, 1);
    expect(await count('devices', ALICE)).toBe(MAX_DEVICES);
  });
});

// Without it, requests that arrive together would each see that there is still room.
it.each([
  ['items', `insert into items (title) values ('a')`],
  ['devices', `insert into devices (installation_id, platform) values (gen_random_uuid(), 'ios')`],
])('saving %s holds a lock of the person', async (table, sql) => {
  // This lock exactly: on the real database the tests share a transaction, which keeps others too.
  const { rows } = await actAs(db, ALICE, async (tx) => {
    await tx.query(sql);
    return tx.query(
      `select 1 from pg_locks
       where locktype = 'advisory' and pid = pg_backend_pid()
         and (classid::bigint << 32 | objid::bigint) = hashtextextended($1, 0)`,
      [`${table}:${ALICE.userId}`],
    );
  });
  expect(rows).toHaveLength(1);
});

describe('one part of the list', () => {
  interface Page {
    items: { id: string; title: string; created_at: string }[];
    has_more: boolean;
  }
  const page = async (person: Person, args = '', params: unknown[] = []) =>
    (await as(person, `select list_items(${args}) as page`, params)).rows[0]?.['page'] as Page;

  // Three items for every moment, so that the time alone does not decide.
  const fill = (person: Person, many: number) =>
    db.query(
      `insert into items (owner_id, title, created_at)
       select $1, 'Item ' || n, '2026-01-01T00:00:00.123456Z'::timestamptz + n / 3 * interval '1 microsecond'
       from generate_series(1, $2::int) n`,
      [person.userId, many],
    );

  it('goes through every item once, newest first, also while the list changes', async () => {
    await fill(ALICE, 50);
    const { rows } = await as(ALICE, 'select id from items order by created_at desc, id desc');
    const seen: string[] = [];
    let last: Page['items'][number] | undefined;
    for (let more = true; more;) {
      const part = await page(ALICE, 'before_created_at => $1, before_id => $2, page_size => 7', [
        last?.created_at ?? null,
        last?.id ?? null,
      ]);
      seen.push(...part.items.map(({ id }) => id));
      last = part.items.at(-1);
      more = part.has_more;
      await as(ALICE, `insert into items (title) values ('new')`);
    }
    expect(seen).toEqual(rows.map((row) => row['id']));
  });

  it('says that there is more only when there is', async () => {
    await fill(ALICE, ITEM_PAGE_SIZE);
    expect(await page(ALICE)).toMatchObject({ has_more: false });
    await fill(ALICE, 1);
    const full = await page(ALICE);
    expect([full.items.length, full.has_more]).toEqual([ITEM_PAGE_SIZE, true]);
  });

  it('is never larger than the limit', async () => {
    await fill(ALICE, ITEM_PAGE_MAX + 5);
    expect((await page(ALICE, 'page_size => 100000')).items).toHaveLength(ITEM_PAGE_MAX);
    expect((await page(ALICE, 'page_size => -1')).items).toHaveLength(1);
    expect((await page(ALICE, 'page_size => null')).items).toHaveLength(ITEM_PAGE_SIZE);
  });

  it('searches for exactly what was written', async () => {
    await db.query(
      `insert into items (owner_id, title) values ($1, 'Milk 100%'), ($1, 'MILK'), ($1, 'חלב')`,
      [ALICE.userId],
    );
    const found = async (search: string | null) =>
      (await page(ALICE, 'search => $1', [search])).items.map(({ title }) => title).sort();
    expect(await found(' milk ')).toEqual(['MILK', 'Milk 100%']);
    expect(await found('%')).toEqual(['Milk 100%']);
    expect(await found('_')).toEqual([]);
    expect(await found('חל')).toEqual(['חלב']);
    expect(await found(null)).toHaveLength(3);
  });

  it('is only of the person who asks, also for an admin', async () => {
    await fill(BOB, 3);
    for (const person of [ALICE, ADMIN]) {
      expect(await page(person)).toEqual({ items: [], has_more: false });
      expect(await page(person, `search => 'Item'`)).toEqual({ items: [], has_more: false });
    }
    await expect(page(GUEST)).rejects.toThrow('permission denied');
  });

  it('is empty for someone who was signed out from another device', async () => {
    await fill(ALICE, 1);
    const closed = { ...ALICE, sessionId: '99999999-0000-4000-8000-000000000000' };
    expect(await page(closed)).toEqual({ items: [], has_more: false });
    expect((await page(ALICE)).items).toHaveLength(1);
  });
});
