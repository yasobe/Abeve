import { fitsSetting } from '../app-settings';
import { z } from 'zod';

/** What the dashboard shows and does. The database checks the admin on every call: see supabase/migrations. */

/** Keep in sync with `limit 20` in the admin functions of the database. */
export const ADMIN_PAGE_SIZE = 20;

export const BLOCK_REASONS = ['spam', 'abuse', 'security', 'owner_request'] as const;
export const RELEASE_REASONS = ['resolved', 'mistake', 'owner_request'] as const;
export type BlockReason = (typeof BLOCK_REASONS)[number];
export type ReleaseReason = (typeof RELEASE_REASONS)[number];

const reasonsFor = (blocked: boolean): readonly string[] =>
  blocked ? BLOCK_REASONS : RELEASE_REASONS;

export const blockChangeSchema = z
  .object({
    userId: z.uuid(),
    blocked: z.boolean(),
    reason: z.enum([...BLOCK_REASONS, ...RELEASE_REASONS]),
  })
  .refine(({ blocked, reason }) => reasonsFor(blocked).includes(reason));
export type BlockChange = z.infer<typeof blockChangeSchema>;

/** `unchanged`: someone else already did it. `self` and `admin`: an admin cannot be blocked from here. */
export const blockResultSchema = z.enum(['done', 'unchanged', 'missing', 'self', 'admin']);
export type BlockResult = z.infer<typeof blockResultSchema>;

export interface AdminUser {
  id: string;
  email: string;
  displayName: string | null;
  createdAt: string | null;
  lastSignInAt: string | null;
  isBlocked: boolean;
  isAdmin: boolean;
}
export interface AdminUserDetails extends AdminUser {
  locale: string | null;
  hasSecondStep: boolean;
  openSessions: number;
}

/**
 * Every kind of line in the log, with its text in i18n. A line of an unknown kind is still shown, by the
 * name it has in the database.
 */
export const LOG_KINDS = {
  switch_changed: { action: 'update', target: 'feature_flags' },
  setting_changed: { action: 'update', target: 'app_settings' },
  role_given: { action: 'insert', target: 'user_roles' },
  role_renewed: { action: 'update', target: 'user_roles' },
  role_removed: { action: 'delete', target: 'user_roles' },
  user_blocked: { action: 'user.block', target: 'users' },
  user_released: { action: 'user.unblock', target: 'users' },
  user_viewed: { action: 'user.view', target: 'users' },
  users_listed: { action: 'user.list', target: 'users' },
  job_retried: { action: 'job.retry', target: 'jobs' },
  account_deleted: { action: 'account.deleted', target: null },
} as const;
export type LogKind = keyof typeof LOG_KINDS;
export const logKindSchema = z.enum(Object.keys(LOG_KINDS) as [LogKind, ...LogKind[]]);

export function kindOf(action: string, targetType: string | null): LogKind | null {
  const kinds = Object.entries(LOG_KINDS) as [LogKind, { action: string; target: string | null }][];
  return (
    kinds.find(([, kind]) => kind.action === action && kind.target === targetType)?.[0] ?? null
  );
}

export interface LogEntry {
  id: number;
  createdAt: string;
  /** `null` for a kind that this version does not know. */
  kind: LogKind | null;
  /** As it is in the database. */
  action: string;
  /** `null` if it was not done by a person, or if the account was deleted. */
  actorEmail: string | null;
  targetId: string | null;
  details: Record<string, unknown>;
}

const daySchema = z.iso.date();
export interface LogFilter {
  kind: LogKind | null;
  /** Days in UTC, like 2026-01-31. Both are included. */
  from: string | null;
  until: string | null;
  page: number;
}

export const JOB_STATUSES = ['queued', 'running', 'done', 'dead'] as const;
export type JobStatus = (typeof JOB_STATUSES)[number];
export interface AdminJob {
  id: string;
  kind: string;
  status: JobStatus;
  attempts: number;
  lastError: string | null;
  createdAt: string;
  /** When it may run next. Only says something while it is waiting. */
  runAt: string;
  finishedAt: string | null;
}
export interface JobList {
  counts: Record<JobStatus, number>;
  jobs: AdminJob[];
}

export interface AdminSwitch {
  key: string;
  enabled: boolean;
  description: string | null;
  isPublic: boolean;
  updatedAt: string;
}
export type SettingValue = z.infer<typeof settingValueSchema>;
/** What a setting may become. Never empty: see `parseSetting`. */
export type NewSettingValue = NonNullable<SettingValue>;
export const settingValueSchema = z.json();
export interface AdminSetting {
  key: string;
  value: SettingValue;
  description: string | null;
  isPublic: boolean;
  updatedAt: string;
}

export interface Page<Entry> {
  total: number;
  entries: Entry[];
}

/** `seenAt` is `updatedAt` of what the admin looked at. If it changed since then, nothing happens. */
interface Seen {
  key: string;
  seenAt: string;
}

export interface AdminRepository {
  listUsers(search: string, page: number): Promise<Page<AdminUser>>;
  /** `null` if there is no such person. */
  getUser(id: string): Promise<AdminUserDetails | null>;
  setBlocked(change: BlockChange): Promise<BlockResult>;
  listSwitches(): Promise<AdminSwitch[]>;
  listSettings(): Promise<AdminSetting[]>;
  /** Both return false if someone else changed it meanwhile. */
  setSwitch(change: Seen & { enabled: boolean }): Promise<boolean>;
  setSetting(change: Seen & { value: NewSettingValue }): Promise<boolean>;
  readLog(filter: LogFilter): Promise<Page<LogEntry>>;
  listJobs(status: JobStatus | null, page: number): Promise<JobList>;
  /** Returns false if the job is not stopped, for example after a second click. */
  retryJob(id: string): Promise<boolean>;
}

// What comes from the address of a page. A value that makes no sense is ignored ------------------------

const first = (value: unknown): unknown => (Array.isArray(value) ? (value as unknown[])[0] : value);
const read = <T>(schema: z.ZodType<T>, value: unknown): T | null =>
  schema.safeParse(first(value)).data ?? null;

/** What comes after ? in an address. */
export type PageQuery = Record<string, string | string[] | undefined>;
const MAX_PAGE = 100_000;

export const readPage = (query: PageQuery): number =>
  read(z.coerce.number().int().min(1).max(MAX_PAGE), query['page']) ?? 1;
export const readSearch = (query: PageQuery): string =>
  (read(z.string(), query['search']) ?? '').trim().slice(0, 200);
export const readJobStatus = (query: PageQuery): JobStatus | null =>
  read(z.enum(JOB_STATUSES), query['status']);
export const readLogFilter = (query: PageQuery): LogFilter => ({
  kind: read(logKindSchema, query['kind']),
  from: read(daySchema, query['from']),
  until: read(daySchema, query['until']),
  page: readPage(query),
});

/**
 * The new value of a setting, as it was typed. It keeps the kind it had, because an app that expects a
 * number stops working when it gets a word. `null` if it does not fit.
 */
export function parseSetting(
  { key, value: current }: { key: string; value: SettingValue },
  typed: string,
): NewSettingValue | null {
  if (typeof current === 'string') {
    return typed.length <= 1000 && fitsSetting(key, typed) ? typed : null;
  }
  let value: unknown;
  try {
    value = JSON.parse(typed);
  } catch {
    // It stays undefined, which is never the kind of a setting.
  }
  // Stryker disable next-line EqualityOperator: two answers are compared, so the opposite question fits too
  const kind = (one: unknown) => `${typeof one} ${Array.isArray(one)} ${one === null}`;
  if (kind(value) !== kind(current) || typed.length > 1000) return null;
  return settingValueSchema.parse(value) ?? null;
}
/** The text of a setting, for the field. */
export const showSetting = (value: SettingValue): string =>
  typeof value === 'string' ? value : JSON.stringify(value);
