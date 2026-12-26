import { readFileSync } from 'node:fs';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { createTestDatabase, type TestDatabase } from './database';

let db: TestDatabase;
beforeAll(async () => {
  db = await createTestDatabase();
}, 60_000);
afterAll(() => db.close());

it('says for every table what it keeps about a person', async () => {
  const document = readFileSync(new URL('../../docs/store-privacy.md', import.meta.url), 'utf8');
  const { rows } = await db.query<{ name: string }>(
    `select format('%s.%s', schemaname, tablename) as name from pg_tables
     where schemaname in ('public', 'private') order by 1`,
  );
  expect(rows.length).toBeGreaterThan(5);
  // One row for each table: its name, and what is personal in it. When it is removed may be empty.
  const missing = rows.filter(({ name }) => !document.includes(`\n| \`${name}\` | `));
  expect(missing).toEqual([]);
});
