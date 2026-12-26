import { readdir, readFile } from 'node:fs/promises';
import { PGlite, type Transaction } from '@electric-sql/pglite';

const MIGRATIONS = new URL('../migrations/', import.meta.url);

/**
 * LOCAL SUBSTITUTE for the parts of Supabase that migrations rely on: API roles, auth.users,
 * auth.uid() and the default grants. It does not replace a run against a staging project.
 */
const SUPABASE_STUB = `
  create role anon nologin;
  create role authenticated nologin;
  create role service_role nologin bypassrls;
  create schema auth;
  create table auth.users (id uuid primary key);
  create function auth.uid() returns uuid language sql stable as
    $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
  grant usage on schema auth, public to anon, authenticated, service_role;
  alter default privileges in schema public
    grant all on tables to anon, authenticated, service_role;
`;

/** A real Postgres, in memory, with every migration applied in order. */
export async function createTestDatabase(): Promise<PGlite> {
  const db = new PGlite();
  await db.exec(SUPABASE_STUB);
  const files = (await readdir(MIGRATIONS)).filter((name) => name.endsWith('.sql')).sort();
  for (const file of files) {
    await db.exec(await readFile(new URL(file, MIGRATIONS), 'utf8'));
  }
  return db;
}

/** Runs queries the way the Supabase API does: as an API role, for one user. */
export function actAs<T>(
  db: PGlite,
  role: 'anon' | 'authenticated',
  userId: string | null,
  run: (tx: Transaction) => Promise<T>,
): Promise<T> {
  return db.transaction(async (tx) => {
    await tx.query(`select set_config('request.jwt.claim.sub', $1, true)`, [userId ?? '']);
    await tx.exec(`set local role ${role}`);
    return run(tx);
  });
}
