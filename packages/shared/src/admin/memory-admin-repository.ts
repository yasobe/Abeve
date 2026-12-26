import {
  ADMIN_PAGE_SIZE,
  blockChangeSchema,
  LOG_KINDS,
  type AdminJob,
  type AdminRepository,
  type AdminSetting,
  type AdminSwitch,
  type AdminUserDetails,
  type LogEntry,
  type LogKind,
} from './admin';

const ADMIN_EMAIL = 'admin@example.com';
const id = (block: string, n: number) =>
  `${block.repeat(8)}-0000-4000-8000-${String(n).padStart(12, '0')}`;
const day = (n: number) => `2026-01-${String(n).padStart(2, '0')}T09:00:00.000Z`;

function samplePeople(): AdminUserDetails[] {
  const people = Array.from({ length: 24 }, (_, i) => ({
    id: id('a', i + 1),
    email: `person-${i + 1}@example.com`,
    displayName: i % 3 === 0 ? null : `Sample ${i + 1}`,
    createdAt: day(28 - i),
    lastSignInAt: i % 4 === 0 ? null : day(28),
    isBlocked: i === 2,
    isAdmin: false,
    locale: i % 2 === 0 ? 'he' : 'en',
    hasSecondStep: false,
    openSessions: i === 2 ? 0 : 1,
  }));
  const admin = {
    ...{ id: id('b', 1), email: ADMIN_EMAIL, displayName: null, locale: 'he' },
    ...{ createdAt: day(29), lastSignInAt: day(29), openSessions: 1 },
    ...{ isBlocked: false, isAdmin: true, hasSecondStep: true },
  };
  return [admin, ...people];
}

const sampleJob = (n: number, job: Partial<AdminJob>): AdminJob => ({
  id: id('c', n),
  kind: 'email.send',
  status: 'done',
  attempts: 1,
  lastError: null,
  createdAt: day(20 - n),
  runAt: day(20 - n),
  finishedAt: day(20 - n),
  ...job,
});

/** LOCAL SUBSTITUTE: used only in development, until a Supabase project is configured. */
export function createMemoryAdminRepository(): AdminRepository {
  const people = samplePeople();
  const jobs = [
    sampleJob(1, { status: 'queued', attempts: 0, finishedAt: null }),
    sampleJob(2, { kind: 'files.check', status: 'running', finishedAt: null }),
    sampleJob(3, { kind: 'push.send', status: 'dead', attempts: 5, lastError: 'HTTP 500' }),
    sampleJob(4, {}),
    sampleJob(5, { kind: 'jobs.cleanup' }),
  ];
  const switches: AdminSwitch[] = ['sample_switch', 'send_usage_to_posthog'].map((key, i) => ({
    key,
    enabled: i === 0,
    description: i === 0 ? 'Example of a switch' : 'Send usage to PostHog',
    isPublic: true,
    updatedAt: day(1),
  }));
  const settings: AdminSetting[] = [
    ...[{ key: 'sample_limit', value: 10, description: 'Example of a number' }],
    ...[{ key: 'sample_setting', value: 'value', description: 'Example of a text' }],
  ].map((setting) => ({ ...setting, isPublic: false, updatedAt: day(1) }));
  let changes = 0;
  const log: LogEntry[] = [];
  const write = (kind: LogKind, targetId: string | null, details = {}, createdAt?: string) => {
    log.unshift({
      ...{ id: log.length + 1, createdAt: createdAt ?? new Date().toISOString() },
      ...{ kind, action: LOG_KINDS[kind].action, targetId, details, actorEmail: ADMIN_EMAIL },
    });
  };
  write('role_given', id('b', 1), { role: 'admin' }, day(2));
  write('switch_changed', 'sample_switch', { enabled: true }, day(3));
  write('user_blocked', id('a', 3), { reason: 'spam' }, day(4));

  const cut = <Entry>(entries: Entry[], page: number) =>
    entries.slice((page - 1) * ADMIN_PAGE_SIZE, page * ADMIN_PAGE_SIZE);

  /** Changes a row only if it is still the one that the admin saw. */
  const change = <Row extends { key: string; updatedAt: string }>(
    rows: Row[],
    { key, seenAt }: { key: string; seenAt: string },
    next: Partial<Row>,
  ): Row | null => {
    const row = rows.find((one) => one.key === key && one.updatedAt === seenAt);
    if (!row) return null;
    changes += 1;
    return Object.assign(row, next, {
      updatedAt: new Date(Date.now() + changes).toISOString(),
    });
  };

  return {
    listUsers: (search, page) => {
      const looking = search.trim().toLowerCase();
      const found = people.filter(
        ({ email, displayName, id: userId }) =>
          [email, displayName ?? ''].some((text) => text.toLowerCase().includes(looking)) ||
          userId === looking,
      );
      write('users_listed', null, { page, searched: looking !== '' });
      return Promise.resolve({ total: found.length, entries: cut(found, page) });
    },
    getUser: (userId) => {
      const person = people.find((one) => one.id === userId);
      if (person) write('user_viewed', userId);
      return Promise.resolve(person ? { ...person } : null);
    },
    setBlocked: async (input) => {
      const { userId, blocked, reason } = await blockChangeSchema.parseAsync(input);
      const person = people.find((one) => one.id === userId);
      if (!person) return 'missing';
      if (person.isAdmin) return 'self';
      if (person.isBlocked === blocked) return 'unchanged';
      person.isBlocked = blocked;
      if (blocked) person.openSessions = 0;
      write(blocked ? 'user_blocked' : 'user_released', userId, { reason });
      return 'done';
    },
    listSwitches: () => Promise.resolve(structuredClone(switches)),
    listSettings: () => Promise.resolve(structuredClone(settings)),
    setSwitch: ({ enabled, ...seen }) => {
      const row = change(switches, seen, { enabled });
      if (row) write('switch_changed', row.key, { enabled });
      return Promise.resolve(row !== null);
    },
    setSetting: ({ value, ...seen }) => {
      const from = settings.find(({ key }) => key === seen.key)?.value;
      const row = change(settings, seen, { value });
      if (row) write('setting_changed', row.key, { from, to: value });
      return Promise.resolve(row !== null);
    },
    readLog: ({ kind, from, until, page }) => {
      const found = log.filter(
        (entry) =>
          (kind === null || entry.kind === kind) &&
          (from === null || entry.createdAt.slice(0, 10) >= from) &&
          (until === null || entry.createdAt.slice(0, 10) <= until),
      );
      return Promise.resolve({ total: found.length, entries: cut(found, page) });
    },
    listJobs: (status, page) => {
      const countOf = (one: string) => jobs.filter((job) => job.status === one).length;
      const found = jobs.filter((job) => status === null || job.status === status);
      return Promise.resolve({
        counts: {
          ...{ queued: countOf('queued'), running: countOf('running') },
          ...{ done: countOf('done'), dead: countOf('dead') },
        },
        jobs: cut(structuredClone(found), page),
      });
    },
    retryJob: (jobId) => {
      const job = jobs.find((one) => one.id === jobId && one.status === 'dead');
      if (job) {
        Object.assign(job, { status: 'queued', finishedAt: null });
        write('job_retried', jobId, { kind: job.kind });
      }
      return Promise.resolve(job !== undefined);
    },
  };
}
