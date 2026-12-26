import type { Person, TestDatabase } from './database';

/** The four kinds of people that every access test covers. */
export const GUEST: Person = { userId: null };
export const ALICE = person('a');
export const BOB = person('b');
/** Has the admin role and signed in with a second step. */
export const ADMIN = { ...person('d'), aal: 'aal2' as const };

function person(letter: string) {
  const id = (block: string) =>
    [8, 4, 4, 4, 12]
      .map((length, i) =>
        i === 2 ? `4${block.repeat(3)}` : i === 3 ? `8${block.repeat(3)}` : block.repeat(length),
      )
      .join('-');
  return { userId: id(letter), sessionId: id(letter).replace(/^./, '1') };
}

export async function addPeople(db: TestDatabase): Promise<void> {
  for (const [name, { userId, sessionId }] of Object.entries({ alice: ALICE, bob: BOB })) {
    await db.query('insert into auth.users (id, email) values ($1, $2)', [
      userId,
      `${name}@test.example.com`,
    ]);
    await db.query(`insert into auth.sessions (id, user_id, aal) values ($1, $2, 'aal1')`, [
      sessionId,
      userId,
    ]);
  }
  await addAdmin(db);
}

export async function addAdmin(db: TestDatabase): Promise<void> {
  await db.query(`insert into auth.users (id, email) values ($1, 'admin@test.example.com')`, [
    ADMIN.userId,
  ]);
  await db.query(`insert into auth.sessions (id, user_id, aal) values ($1, $2, 'aal2')`, [
    ADMIN.sessionId,
    ADMIN.userId,
  ]);
  await db.query(
    `insert into auth.mfa_factors (id, user_id, factor_type, status, created_at, updated_at)
     values ($1, $1, 'totp', 'verified', now() - interval '1 day', now())`,
    [ADMIN.userId],
  );
  await db.query(`insert into public.user_roles (user_id, role) values ($1, 'admin')`, [
    ADMIN.userId,
  ]);
}
