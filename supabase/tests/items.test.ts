import type { PGlite } from '@electric-sql/pglite';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { actAs, createTestDatabase } from './database';

const ALICE = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const BOB = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';

let db: PGlite;

beforeAll(async () => {
  db = await createTestDatabase();
  await db.query('insert into auth.users (id) values ($1), ($2)', [ALICE, BOB]);
}, 60_000);

afterAll(() => db.close());

beforeEach(async () => {
  await db.exec('delete from public.items');
  await db.query('insert into public.items (owner_id, title) values ($1, $2)', [BOB, 'of Bob']);
});

const asAlice = <T>(run: Parameters<typeof actAs<T>>[3]) => actAs(db, 'authenticated', ALICE, run);

it('protects every public table with row level security', async () => {
  const { rows } = await db.query(
    `select relname from pg_class
     where relnamespace = 'public'::regnamespace and relkind in ('r', 'p') and not relrowsecurity`,
  );
  expect(rows).toEqual([]);
});

describe('items', () => {
  it('belong to the user who created them', async () => {
    const { rows } = await asAlice((tx) =>
      tx.query(`insert into items (title) values ('of Alice') returning owner_id`),
    );
    expect(rows).toEqual([{ owner_id: ALICE }]);
  });

  it('are visible only to their owner', async () => {
    await asAlice((tx) => tx.query(`insert into items (title) values ('of Alice')`));
    const { rows } = await asAlice((tx) => tx.query('select title from items'));
    expect(rows).toEqual([{ title: 'of Alice' }]);
  });

  it('cannot be changed or deleted by someone else', async () => {
    const updated = await asAlice((tx) => tx.query(`update items set title = 'stolen'`));
    const deleted = await asAlice((tx) => tx.query('delete from items'));
    expect([updated.affectedRows, deleted.affectedRows]).toEqual([0, 0]);
    expect((await db.query('select title from items')).rows).toEqual([{ title: 'of Bob' }]);
  });

  it('cannot be created for, or moved to, another user', async () => {
    await expect(
      asAlice((tx) => tx.query(`insert into items (owner_id, title) values ($1, 'x')`, [BOB])),
    ).rejects.toThrow('permission denied');
    await expect(
      asAlice((tx) => tx.query('update items set owner_id = $1', [BOB])),
    ).rejects.toThrow('permission denied');
  });

  it('are closed to visitors who did not sign in', async () => {
    await expect(actAs(db, 'anon', null, (tx) => tx.query('select * from items'))).rejects.toThrow(
      'permission denied',
    );
  });

  it('cannot be created by visitors who did not sign in', async () => {
    await expect(
      actAs(db, 'anon', null, (tx) => tx.query(`insert into items (title) values ('x')`)),
    ).rejects.toThrow('permission denied');
  });

  // The same lists are tested against the app rule in packages/shared.
  it.each(['x'.repeat(120), '😀'.repeat(120)])('accept the longest title', async (title) => {
    const { affectedRows } = await asAlice((tx) =>
      tx.query('insert into items (title) values ($1)', [title]),
    );
    expect(affectedRows).toBe(1);
  });

  it.each([
    ...['', '   ', '\n', '\t', '\u00a0', '\u3000\ufeff'],
    ...['x'.repeat(121), '😀'.repeat(121), `${' '.repeat(1000)}x`],
  ])('reject an invalid title: %j', async (title) => {
    await expect(
      asAlice((tx) => tx.query('insert into items (title) values ($1)', [title])),
    ).rejects.toThrow('items_title_check');
  });

  it('are deleted together with their owner', async () => {
    await db.query('delete from auth.users where id = $1', [BOB]);
    expect((await db.query('select * from items')).rows).toEqual([]);
    await db.query('insert into auth.users (id) values ($1)', [BOB]);
  });
});
