import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { findAccessProblems } from './access-rules';
import { actAs, createTestDatabase, type Person, type TestDatabase } from './database';
import { addPeople, ADMIN, ALICE, BOB, GUEST } from './people';

let db: TestDatabase;

/** Tables where each row belongs to one person, and the column that says who. */
const PRIVATE_TABLES: Record<string, { owner: string; adminReads: boolean }> = {
  items: { owner: 'owner_id', adminReads: false },
  profiles: { owner: 'user_id', adminReads: true },
  user_settings: { owner: 'user_id', adminReads: false },
  user_roles: { owner: 'user_id', adminReads: true },
  devices: { owner: 'user_id', adminReads: false },
  audit_log: { owner: 'actor_id', adminReads: true },
};
/** Tables about the system. Each row says if everyone may read it. Only an admin changes them. */
const SYSTEM_TABLES = {
  feature_flags: { change: 'enabled = not enabled' },
  app_settings: { change: `value = '"changed"'` },
};

beforeAll(async () => {
  db = await createTestDatabase();
  await addPeople(db);
  // Profiles and settings are created together with the user.
  for (const { userId } of [ALICE, BOB]) {
    await db.query(`insert into items (owner_id, title) values ($1, 'private')`, [userId]);
    await db.query(
      `insert into devices (user_id, installation_id, platform) values ($1, gen_random_uuid(), 'ios')`,
      [userId],
    );
    await db.query(`insert into audit_log (actor_id, action) values ($1, 'test')`, [userId]);
    // The role itself is not enough for admin rights, see "admin" below.
    await db.query(`insert into user_roles (user_id, role) values ($1, 'admin')`, [userId]);
  }
  await db.exec(`
    insert into feature_flags (key, is_public) values ('test_public', true), ('test_hidden', false);
    insert into app_settings (key, value, is_public)
      values ('test_public', '1', true), ('test_hidden', '2', false);
  `);
}, 60_000);

afterAll(() => db.close());

/** What happens when someone tries: the number of rows, or 'refused'. */
async function attempt(person: Person, sql: string, params: unknown[] = []) {
  try {
    const { rows, affected } = await actAs(db, person, (tx) => tx.query(sql, params));
    return sql.startsWith('select') ? rows.length : affected;
  } catch (error) {
    if (/permission denied|row-level security/.test(String(error))) return 'refused';
    throw error;
  }
}

async function columnsOf(table: string) {
  const { rows } = await db.query<{ name: string }>(
    `select attname as name from pg_attribute
     where attrelid = $1::regclass and attnum > 0 and not attisdropped and attidentity = ''`,
    [`public.${table}`],
  );
  return rows.map(({ name }) => name);
}

describe('the rules', () => {
  it('hold for every table, view and function', async () => {
    expect(await findAccessProblems(db)).toEqual([]);
  });

  it.each([
    ['create table public.forgotten (id int)', 'public.forgotten: row level security is off'],
    ['create schema other; create table other.forgotten (id int)', 'other.forgotten: row level'],
    ['create view public.leak as select * from public.items', 'public.leak: a view ignores'],
    [
      'create materialized view public.leak as select * from public.items',
      'public.leak: a view ignores',
    ],
    ['create policy open on public.items for select using (true)', 'public.items "open": a policy'],
    ['grant truncate on public.items to anon', 'public.items anon TRUNCATE'],
    [
      `create table public.notes (user_id uuid references auth.users (id));
       alter table public.notes enable row level security;
       grant select on public.notes to authenticated`,
      'public.notes: people who signed out still reach this table',
    ],
    [
      `create function public.leak() returns int language sql security definer as 'select 1';
       grant execute on function public.leak() to anon`,
      'public.leak: anon may call',
    ],
    [
      `create function public.leak() returns int language sql security definer as 'select 1'`,
      'public.leak: a security definer function needs',
    ],
  ])('notice this mistake: %s', async (mistake, problem) => {
    const undo = new Error('undo');
    let problems: string[] = [];
    await db
      .transaction(async (tx) => {
        await tx.exec(mistake);
        problems = await findAccessProblems(tx);
        throw undo;
      })
      .catch((error: unknown) => {
        if (error !== undo) throw error;
      });
    expect(problems.join('\n')).toContain(problem);
  });

  it('are tested for every table', async () => {
    const { rows } = await db.query<{ name: string }>(
      `select relname as name from pg_class
       where relnamespace = 'public'::regnamespace and relkind in ('r', 'p', 'v', 'm', 'f')`,
    );
    // A new table fails here until it is added to one of the lists above.
    expect(rows.map(({ name }) => name).sort()).toEqual(
      [...Object.keys(PRIVATE_TABLES), ...Object.keys(SYSTEM_TABLES)].sort(),
    );
  });
});

describe.each(Object.entries(PRIVATE_TABLES))('%s', (table, { owner, adminReads }) => {
  const rowsOfBob = async () =>
    (await db.query(`select * from ${table} where ${owner} = $1`, [BOB.userId])).rows;

  it('shows Alice her own rows only', async () => {
    expect(await attempt(ALICE, `select 1 from ${table} where ${owner} = $1`, [ALICE.userId])).toBe(
      1,
    );
    expect(
      await attempt(ALICE, `select 1 from ${table} where ${owner} <> $1`, [ALICE.userId]),
    ).toBe(0);
  });

  it('does not let Alice change, delete or replace what belongs to Bob', async () => {
    const before = await rowsOfBob();
    expect(before).toHaveLength(1);

    for (const column of await columnsOf(table)) {
      const sql = `update ${table} set ${column} = ${column} where ${owner} = $1`;
      expect([0, 'refused'], `update ${column}`).toContain(await attempt(ALICE, sql, [BOB.userId]));
    }
    // Without a condition: only the database decides which rows are reached.
    expect([0, 1, 'refused']).toContain(await attempt(ALICE, `delete from ${table}`));
    expect(await attempt(ALICE, `insert into ${table} (${owner}) values ($1)`, [BOB.userId])).toBe(
      'refused',
    );
    expect(await rowsOfBob()).toEqual(before);
  });

  it('does not let Alice give her rows to Bob, or take his', async () => {
    expect(await attempt(ALICE, `update ${table} set ${owner} = $1`, [BOB.userId])).toBe('refused');
  });

  it('closes at once for a device that was signed out', async () => {
    const elsewhere: Person = { userId: BOB.userId, sessionId: ALICE.sessionId };
    const before = await rowsOfBob();
    for (const person of [elsewhere, { userId: BOB.userId }]) {
      expect(await attempt(person, `select 1 from ${table}`)).toBe(0);
      expect([0, 'refused']).toContain(await attempt(person, `delete from ${table}`));
    }
    expect(await rowsOfBob()).toEqual(before);
  });

  it('is closed to a visitor', async () => {
    for (const sql of [
      `select 1 from ${table}`,
      `update ${table} set ${owner} = null`,
      `delete from ${table}`,
      `insert into ${table} default values`,
      `truncate ${table}`,
    ]) {
      expect(await attempt(GUEST, sql), sql).toBe('refused');
    }
  });

  it(`${adminReads ? 'can' : 'cannot'} be read by an admin, and never changed`, async () => {
    const before = await rowsOfBob();
    expect(await attempt(ADMIN, `select 1 from ${table} where ${owner} = $1`, [BOB.userId])).toBe(
      adminReads ? 1 : 0,
    );
    for (const column of await columnsOf(table)) {
      const sql = `update ${table} set ${column} = ${column} where ${owner} = $1`;
      expect([0, 'refused'], `update ${column}`).toContain(await attempt(ADMIN, sql, [BOB.userId]));
    }
    expect([0, 'refused']).toContain(
      await attempt(ADMIN, `delete from ${table} where ${owner} = $1`, [BOB.userId]),
    );
    expect(await rowsOfBob()).toEqual(before);
  });
});

describe.each(Object.entries(SYSTEM_TABLES))('%s', (table, { change }) => {
  it.each([
    ['a visitor', GUEST],
    ['a user', ALICE],
  ])('shows %s the public rows only, and refuses changes', async (_name, person) => {
    expect(await attempt(person, `select 1 from ${table} where key = 'test_public'`)).toBe(1);
    expect(await attempt(person, `select 1 from ${table} where not is_public`)).toBe(0);
    expect([0, 'refused']).toContain(await attempt(person, `update ${table} set ${change}`));
    expect(await attempt(person, `update ${table} set is_public = true`)).toBe('refused');
    expect(await attempt(person, `delete from ${table}`)).toBe('refused');
    expect(await attempt(person, `insert into ${table} (key) values ('mine')`)).toBe('refused');
  });

  it('lets an admin read everything and change the value, and records who did it', async () => {
    expect(await attempt(ADMIN, `select 1 from ${table} where key like 'test_%'`)).toBe(2);
    expect(await attempt(ADMIN, `update ${table} set ${change} where key = 'test_hidden'`)).toBe(1);
    expect(await attempt(ADMIN, `update ${table} set is_public = true`)).toBe('refused');
    expect(await attempt(ADMIN, `delete from ${table}`)).toBe('refused');
    const { rows } = await db.query(
      `select actor_id, action, target_id from audit_log where target_type = $1 and action = 'update'`,
      [table],
    );
    expect(rows).toEqual([{ actor_id: ADMIN.userId, action: 'update', target_id: 'test_hidden' }]);
  });
});

describe('admin', () => {
  const isAdmin = async (person: Person) =>
    (
      await actAs(db, person, (tx) =>
        tx.query<{ yes: boolean }>('select private.is_admin() as yes'),
      )
    ).rows[0]?.yes;

  /** Changes something about the admin, looks, and puts it back. */
  async function isAdminAfter(change: string) {
    const undo = new Error('undo');
    let result: boolean | undefined;
    await db
      .transaction(async (tx) => {
        await tx.query(change, [ADMIN.userId]);
        await tx.query(`select set_config('request.jwt.claims', $1, true)`, [
          JSON.stringify({ sub: ADMIN.userId, session_id: ADMIN.sessionId }),
        ]);
        await tx.exec('set local role authenticated');
        result = (await tx.query<{ yes: boolean }>('select private.is_admin() as yes')).rows[0]
          ?.yes;
        throw undo;
      })
      .catch((error: unknown) => {
        if (error !== undo) throw error;
      });
    return result;
  }

  it('needs the role and a session with a second step', async () => {
    expect(await isAdmin(ADMIN)).toBe(true);
    expect(await isAdmin(ALICE)).toBe(false);
  });

  it('is reported to the apps by the same rule', async () => {
    const ask = async (person: Person) =>
      (
        await actAs(db, person, (tx) =>
          tx.query<{ yes: boolean }>('select public.is_admin() as yes'),
        )
      ).rows[0]?.yes;
    expect([await ask(ADMIN), await ask(ALICE)]).toEqual([true, false]);
    expect(await attempt(GUEST, 'select public.is_admin()')).toBe('refused');
  });

  it('cannot use the session of someone else', async () => {
    expect(await isAdmin({ userId: ALICE.userId, sessionId: ADMIN.sessionId })).toBe(false);
  });

  it.each([
    ['the role is removed', 'delete from public.user_roles where user_id = $1'],
    ['the session is closed', 'delete from auth.sessions where user_id = $1'],
    [
      'the session expired',
      `update auth.sessions set not_after = now() - interval '1 minute' where user_id = $1`,
    ],
    ['the session has one step only', `update auth.sessions set aal = 'aal1' where user_id = $1`],
    ['the second step is removed', 'delete from auth.mfa_factors where user_id = $1'],
    [
      'the second step was added after the role, maybe by someone who took over the mailbox',
      `update auth.mfa_factors set created_at = now() + interval '1 minute' where user_id = $1`,
    ],
  ])('loses the rights at once when %s', async (_name, change) => {
    expect(await isAdminAfter(change)).toBe(false);
  });

  it('cannot be reached by adding the role to yourself', async () => {
    expect(
      await attempt(ALICE, `insert into user_roles (user_id, role) values ($1, 'admin')`, [
        ALICE.userId,
      ]),
    ).toBe('refused');
    expect(await attempt(ALICE, `update user_roles set role = 'admin'`)).toBe('refused');
  });
});
