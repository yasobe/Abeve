import { ALICE, createTestDatabase, addPeople, type TestDatabase } from '@repo/db/testing';
import { randomBytes } from 'node:crypto';
import type { Connections } from '../src/background';
import type { ServerConfig } from '../src/env';
import type { Rpc } from '../src/rpc';

/** Calls the real functions of the migrations, with the role that the secret key has. */
export function createTestRpc(db: TestDatabase): Rpc {
  return (name, args) =>
    db.transaction(async (tx) => {
      const { rows: found } = await tx.query<{ returns_rows: boolean }>(
        `select proretset as returns_rows from pg_proc
         where pronamespace = 'public'::regnamespace and proname = $1`,
        [name],
      );
      await tx.exec('set local role service_role');
      const list = Object.keys(args).map((key, i) => `${key} => $${i + 1}`);
      const call = `public.${name}(${list.join(', ')})`;
      const values = Object.values(args);
      if (found[0]?.returns_rows) return (await tx.query(`select * from ${call}`, values)).rows;
      return (await tx.query<{ value: unknown }>(`select ${call} as value`, values)).rows[0]?.value;
    });
}

export async function createDatabase() {
  const db = await createTestDatabase();
  await addPeople(db);
  await db.query(`update auth.users set email_confirmed_at = now()`);
  await clearJobs(db);
  return { db, rpc: createTestRpc(db) };
}

/** Leaves no work from other tests, and no schedule that is due. */
export async function clearJobs(db: TestDatabase) {
  await db.exec(`
    delete from private.jobs where true;
    update private.job_schedules set next_run_at = now() + interval '1 day';
  `);
}

export interface JobRow {
  kind: string;
  status: string;
  attempts: number;
  last_error: string | null;
  payload: unknown;
}
export const jobsIn = async (db: TestDatabase) =>
  (
    await db.query<JobRow>(
      'select kind, status, attempts, last_error, payload from private.jobs order by created_at, kind',
    )
  ).rows;

/** Skips the time that a job waits before the next attempt. */
export const skipWaiting = (db: TestDatabase) =>
  db.exec(`update private.jobs set run_at = now() where status = 'queued'`);

export async function addPhone(db: TestDatabase, token: string, { userId, sessionId } = ALICE) {
  await db.query(
    `insert into devices (user_id, installation_id, platform, push_token, session_id)
     values ($1, gen_random_uuid(), 'ios', $2, $3)`,
    [userId, token, sessionId],
  );
}

export function testConfig(): ServerConfig {
  return {
    supabase: {
      url: 'http://127.0.0.1:1',
      secretKey: `sb_secret_${randomBytes(8).toString('hex')}`,
    },
    cronSecret: randomBytes(32).toString('hex'),
    webhookSecrets: { example: `whsec_${randomBytes(32).toString('base64')}` },
    email: null,
    push: null,
    localMailUrl: 'http://127.0.0.1:1',
  };
}

export const noConnections: Omit<Connections, 'rpc'> = {
  email: null,
  push: null,
  files: {
    read: () => Promise.resolve(null),
    list: () => Promise.resolve([]),
    remove: () => Promise.resolve(),
  },
};
