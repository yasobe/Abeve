import type { SupabaseClient } from '@supabase/supabase-js';
import { z } from 'zod';
import type { Database } from '../database.types';
import {
  blockChangeSchema,
  blockResultSchema,
  JOB_STATUSES,
  kindOf,
  LOG_KINDS,
  settingValueSchema,
  type AdminRepository,
} from './admin';

const time = z.iso.datetime({ offset: true });
const count = z.number().int().nonnegative();

const userFields = {
  id: z.uuid(),
  email: z.string(),
  display_name: z.string().nullable(),
  created_at: time.nullable(),
  last_sign_in_at: time.nullable(),
  is_blocked: z.boolean(),
  is_admin: z.boolean(),
};
const userSchema = z.object(userFields);
const toUser = (row: z.infer<typeof userSchema>) => ({
  id: row.id,
  email: row.email,
  displayName: row.display_name,
  createdAt: row.created_at,
  lastSignInAt: row.last_sign_in_at,
  isBlocked: row.is_blocked,
  isAdmin: row.is_admin,
});
const usersSchema = z.object({ total: count, users: z.array(userSchema.transform(toUser)) });
const detailsSchema = z
  .object({
    ...userFields,
    locale: z.string().nullable(),
    has_second_step: z.boolean(),
    open_sessions: count,
  })
  .transform((row) => ({
    ...toUser(row),
    locale: row.locale,
    hasSecondStep: row.has_second_step,
    openSessions: row.open_sessions,
  }));

const logSchema = z.object({
  total: count,
  entries: z.array(
    z
      .object({
        id: z.number(),
        created_at: time,
        action: z.string(),
        actor_email: z.string().nullable(),
        target_type: z.string().nullable(),
        target_id: z.string().nullable(),
        details: z.record(z.string(), z.unknown()),
      })
      .transform((row) => ({
        id: row.id,
        createdAt: row.created_at,
        kind: kindOf(row.action, row.target_type),
        action: row.action,
        actorEmail: row.actor_email,
        targetId: row.target_id,
        details: row.details,
      })),
  ),
});

const jobsSchema = z.object({
  counts: z.record(z.enum(JOB_STATUSES), count),
  jobs: z.array(
    z
      .object({
        id: z.uuid(),
        kind: z.string(),
        status: z.enum(JOB_STATUSES),
        attempts: count,
        last_error: z.string().nullable(),
        created_at: time,
        run_at: time,
        finished_at: time.nullable(),
      })
      .transform((row) => ({
        id: row.id,
        kind: row.kind,
        status: row.status,
        attempts: row.attempts,
        lastError: row.last_error,
        createdAt: row.created_at,
        runAt: row.run_at,
        finishedAt: row.finished_at,
      })),
  ),
});

const rowFields = {
  key: z.string(),
  description: z.string().nullable(),
  is_public: z.boolean(),
  updated_at: time,
};
const toRow = (row: {
  key: string;
  description: string | null;
  is_public: boolean;
  updated_at: string;
}) => ({
  key: row.key,
  description: row.description,
  isPublic: row.is_public,
  updatedAt: row.updated_at,
});
const switchesSchema = z.array(
  z
    .object({ ...rowFields, enabled: z.boolean() })
    .transform((row) => ({ ...toRow(row), enabled: row.enabled })),
);
const settingsSchema = z.array(
  z
    .object({ ...rowFields, value: settingValueSchema })
    .transform((row) => ({ ...toRow(row), value: row.value })),
);
const changedSchema = z.array(z.object({ key: z.string() }));

/** Runs with the session of the admin, and never with the secret key: the database decides. */
export function createSupabaseAdminRepository(client: SupabaseClient<Database>): AdminRepository {
  const check = <T>(what: string, { data, error }: { data: T; error: unknown }): T => {
    if (error) throw new Error(what, { cause: error });
    return data;
  };

  return {
    listUsers: async (search, page) => {
      const data = check(
        'Could not list people',
        await client.rpc('admin_list_users', { search, page }),
      );
      const { total, users } = usersSchema.parse(data);
      return { total, entries: users };
    },
    getUser: async (id) => {
      const data = check(
        'Could not open a person',
        await client.rpc('admin_get_user', { target: id }),
      );
      return detailsSchema.nullable().parse(data);
    },
    setBlocked: async (change) => {
      const { userId, blocked, reason } = blockChangeSchema.parse(change);
      const args = { target: userId, blocked, reason };
      const data = check('Could not block or release', await client.rpc('admin_set_blocked', args));
      return blockResultSchema.parse(data);
    },
    listSwitches: async () => {
      const columns = 'key, enabled, description, is_public, updated_at';
      const answer = await client.from('feature_flags').select(columns).order('key');
      return switchesSchema.parse(check('Could not load the switches', answer));
    },
    listSettings: async () => {
      const columns = 'key, value, description, is_public, updated_at';
      const answer = await client.from('app_settings').select(columns).order('key');
      return settingsSchema.parse(check('Could not load the settings', answer));
    },
    setSwitch: async ({ key, seenAt, enabled }) => {
      const answer = await client
        .from('feature_flags')
        .update({ enabled })
        .eq('key', key)
        .eq('updated_at', seenAt)
        .select('key');
      return changedSchema.parse(check('Could not change a switch', answer)).length === 1;
    },
    setSetting: async ({ key, seenAt, value }) => {
      const answer = await client
        .from('app_settings')
        .update({ value })
        .eq('key', key)
        .eq('updated_at', seenAt)
        .select('key');
      return changedSchema.parse(check('Could not change a setting', answer)).length === 1;
    },
    readLog: async ({ kind, from, until, page }) => {
      const { action, target } = kind === null ? { action: null, target: null } : LOG_KINDS[kind];
      const answer = await client.rpc('admin_read_log', {
        page,
        ...(action !== null && { only_action: action }),
        ...(target !== null && { only_target: target }),
        ...(from !== null && { from_day: from }),
        ...(until !== null && { until_day: until }),
      });
      return logSchema.parse(check('Could not read the log', answer));
    },
    listJobs: async (status, page) => {
      const args = { page, ...(status !== null && { only_status: status }) };
      const answer = await client.rpc('admin_list_jobs', args);
      return jobsSchema.parse(check('Could not list the jobs', answer));
    },
    retryJob: async (id) => {
      const answer = await client.rpc('admin_retry_job', { job_id: z.uuid().parse(id) });
      return z.boolean().parse(check('Could not try the job again', answer));
    },
  };
}
