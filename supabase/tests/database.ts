import { readdir, readFile } from 'node:fs/promises';
import { PGlite } from '@electric-sql/pglite';
import pg from 'pg';

const MIGRATIONS = new URL('../migrations/', import.meta.url);

/**
 * LOCAL SUBSTITUTE for the parts of Supabase that migrations rely on: API roles, the auth schema and
 * the default grants. `pnpm verify stack` runs the same tests against the real local Supabase.
 *
 * Default grants are the worst case on purpose. Older projects give the API roles every right on a new
 * table, and every project gives them TRUNCATE, which ignores row level security. `service_role` gets
 * nothing, so a migration that forgets a grant fails here and not in production.
 */
const SUPABASE_STUB = `
  create role anon nologin;
  create role authenticated nologin;
  create role service_role nologin bypassrls;
  create schema auth;
  create type auth.aal_level as enum ('aal1', 'aal2', 'aal3');
  create type auth.factor_type as enum ('totp', 'webauthn', 'phone');
  create type auth.factor_status as enum ('unverified', 'verified');
  create table auth.users (
    instance_id uuid, id uuid primary key, aud text, role text, email text unique,
    encrypted_password text, email_confirmed_at timestamptz, last_sign_in_at timestamptz,
    confirmation_token text, recovery_token text, email_change_token_new text, email_change text,
    raw_app_meta_data jsonb, raw_user_meta_data jsonb,
    banned_until timestamptz, deleted_at timestamptz, created_at timestamptz, updated_at timestamptz
  );
  create table auth.identities (
    id uuid primary key default gen_random_uuid(), provider_id text not null,
    user_id uuid not null references auth.users (id) on delete cascade,
    identity_data jsonb not null, provider text not null,
    last_sign_in_at timestamptz, created_at timestamptz, updated_at timestamptz,
    unique (provider_id, provider)
  );
  create table auth.sessions (
    id uuid primary key, user_id uuid not null references auth.users (id) on delete cascade,
    aal auth.aal_level, not_after timestamptz, created_at timestamptz, updated_at timestamptz,
    user_agent text, ip inet
  );
  create table auth.audit_log_entries (
    instance_id uuid, id uuid primary key, payload json, created_at timestamptz,
    ip_address varchar(64) not null default ''
  );
  create table auth.mfa_factors (
    id uuid primary key, user_id uuid not null references auth.users (id) on delete cascade,
    factor_type auth.factor_type not null, status auth.factor_status not null,
    created_at timestamptz not null, updated_at timestamptz not null
  );
  create function auth.jwt() returns jsonb language sql stable as
    $$ select nullif(current_setting('request.jwt.claims', true), '')::jsonb $$;
  create function auth.uid() returns uuid language sql stable as
    $$ select (auth.jwt() ->> 'sub')::uuid $$;
  create schema storage;
  create table storage.buckets (
    id text primary key, name text not null, public boolean default false,
    file_size_limit bigint, allowed_mime_types text[]
  );
  create table storage.objects (
    id uuid primary key default gen_random_uuid(), bucket_id text references storage.buckets (id),
    name text, metadata jsonb, created_at timestamptz default now(), version text,
    unique (bucket_id, name)
  );
  create function storage.operation() returns text language sql stable as
    $$ select current_setting('storage.operation', true) $$;
  alter table storage.objects enable row level security;
  create function storage.foldername(name text) returns text[] language sql immutable as
    $$ select (string_to_array(name, '/'))[1 : array_length(string_to_array(name, '/'), 1) - 1] $$;
  grant usage on schema auth, public, storage to anon, authenticated, service_role;
  grant all on storage.objects to anon, authenticated, service_role;
  alter default privileges in schema public grant all on tables to anon, authenticated;
  alter default privileges in schema public grant all on functions to anon, authenticated;
  alter default privileges in schema public grant all on sequences to anon, authenticated;
`;

export interface QueryResult<Row> {
  rows: Row[];
  /** How many rows a statement changed. */
  affected: number;
}

export interface Queries {
  query<Row = Record<string, unknown>>(sql: string, params?: unknown[]): Promise<QueryResult<Row>>;
  /** Several statements at once, without parameters. */
  exec(sql: string): Promise<void>;
}

export interface TestDatabase extends Queries {
  /** Runs everything or nothing. The API role and the user are reset afterwards. */
  transaction<T>(run: (tx: Queries) => Promise<T>): Promise<T>;
  close(): Promise<void>;
}

/** A real Postgres with every migration: in memory, or the local Supabase when TEST_DATABASE_URL is set. */
export function createTestDatabase(): Promise<TestDatabase> {
  const url = process.env['TEST_DATABASE_URL'];
  return url ? openLocalSupabase(url) : openInMemory();
}

async function openInMemory(): Promise<TestDatabase> {
  const db = new PGlite();
  await db.exec(SUPABASE_STUB);
  const files = (await readdir(MIGRATIONS)).filter((name) => name.endsWith('.sql')).sort();
  for (const file of files) {
    await db.exec(await readFile(new URL(file, MIGRATIONS), 'utf8'));
  }
  const queries = (target: Pick<PGlite, 'query' | 'exec'>): Queries => ({
    query: async (sql, params = []) => {
      const { rows, affectedRows } = await target.query(sql, params);
      // The caller says which columns it asked for.
      return { rows: rows as never[], affected: affectedRows ?? 0 };
    },
    exec: async (sql) => {
      await target.exec(sql);
    },
  });
  return {
    ...queries(db),
    transaction: (run) => db.transaction((tx) => run(queries(tx))),
    close: () => db.close(),
  };
}

/** Everything happens inside one transaction that is rolled back, so local data is never changed. */
async function openLocalSupabase(url: string): Promise<TestDatabase> {
  if (!['127.0.0.1', 'localhost'].includes(new URL(url).hostname)) {
    throw new Error('TEST_DATABASE_URL must point to this computer');
  }
  const client = new pg.Client({ connectionString: url });
  await client.connect();
  await client.query('begin');

  const queries: Queries = {
    query: async (sql, params = []) => {
      const { rows, rowCount } = await client.query(sql, params);
      return { rows: rows as never[], affected: rowCount ?? 0 };
    },
    exec: async (sql) => {
      await client.query(sql);
    },
  };
  let depth = 0;
  const transaction = async <T>(run: (tx: Queries) => Promise<T>): Promise<T> => {
    const savepoint = `s${depth++}`;
    await client.query(`savepoint ${savepoint}`);
    try {
      const result = await run(queries);
      await client.query(`reset role; select set_config('request.jwt.claims', '', true)`);
      await client.query(`release savepoint ${savepoint}`);
      return result;
    } catch (error) {
      await client.query(`rollback to savepoint ${savepoint}`);
      throw error;
    } finally {
      depth--;
    }
  };
  return {
    // A failed statement would abort the outer transaction, so each one gets its own savepoint.
    query: (sql, params) => transaction((tx) => tx.query(sql, params)),
    exec: (sql) => transaction((tx) => tx.exec(sql)),
    transaction,
    close: async () => {
      await client.query('rollback');
      await client.end();
    },
  };
}

export interface Person {
  /** `null` is a visitor who did not sign in. */
  userId: string | null;
  sessionId?: string;
  /** How many steps of sign-in the token passed. */
  aal?: 'aal1' | 'aal2';
}

/** Runs queries the way the Supabase API does: as an API role, with the claims of one user. */
export function actAs<T>(
  db: TestDatabase,
  { userId, sessionId, aal = 'aal1' }: Person,
  run: (tx: Queries) => Promise<T>,
): Promise<T> {
  const role = userId === null ? 'anon' : 'authenticated';
  return db.transaction(async (tx) => {
    const claims = userId === null ? { role } : { role, sub: userId, session_id: sessionId, aal };
    await tx.query(`select set_config('request.jwt.claims', $1, true)`, [JSON.stringify(claims)]);
    await tx.exec(`set local role ${role}`);
    return run(tx);
  });
}
