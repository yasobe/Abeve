// The logic of the restore drill. The steps are the official ones:
// https://supabase.com/docs/guides/self-hosting/restore-from-platform

/** A new project may give more rights than the old one, and the backup only adds rights. */
export const RESET_PRIVILEGES = ['tables', 'sequences', 'functions']
  .map(
    (kind) =>
      `alter default privileges for role postgres in schema public revoke all on ${kind} from anon, authenticated, service_role;`,
  )
  .join('\n');

/**
 * The backup of the structure leaves out what we added to the tables of the sign-in and file servers.
 * Without it nobody could open their files, and a new account would have no profile.
 */
export const extractCustom = (dump) =>
  `${dump
    .split(/\n\s*\n/)
    .map((block) => block.trim())
    .filter(
      (block) =>
        /^CREATE (POLICY|OR REPLACE TRIGGER|CONSTRAINT TRIGGER) /.test(block) &&
        !/EXECUTE FUNCTION "(auth|storage)"\./.test(block),
    )
    .join('\n\n')}\n`;

const OURS = `('public', 'private')`;
const WITH_DATA = `('public', 'private', 'auth', 'storage')`;
// Each server writes these by itself when it starts, or they say when something was last used.
const NOT_DATA = `('auth.schema_migrations', 'storage.migrations')`;

/** Every query gives one line for each thing, so a difference says what is different. */
export const FINGERPRINT = {
  // The number of rows and a hash of their content, for every table.
  data: `
    select format('%s.%s %s', t.schemaname, t.tablename, (xpath('/row/line/text()', query_to_xml(format(
      'select count(*) || '' '' || md5(coalesce(string_agg(r::text, chr(10) order by r::text), '''')) as line from %I.%I r',
      t.schemaname, t.tablename), false, true, '')))[1]::text)
    from pg_tables t
    where t.schemaname in ${WITH_DATA} and t.schemaname || '.' || t.tablename not in ${NOT_DATA}
    order by 1;`,
  policies: `
    select format('%s.%s %s %s %s %s %s %s', schemaname, tablename, policyname, permissive, roles, cmd, qual, with_check)
    from pg_policies order by 1;`,
  'row level security': `
    select format('%s %s', c.oid::regclass, c.relrowsecurity) from pg_class c
    where c.relkind = 'r' and c.relnamespace::regnamespace::text in ${WITH_DATA} order by 1;`,
  triggers: `
    select format('%s %s', t.tgrelid::regclass, pg_get_triggerdef(t.oid)) from pg_trigger t join pg_class c on c.oid = t.tgrelid
    where not t.tgisinternal and c.relnamespace::regnamespace::text in ${WITH_DATA} order by 1;`,
  // Without a list of rights Postgres uses its default ones, which are written here in full.
  rights: `
    select format('%s %s', c.oid::regclass, a) from pg_class c, unnest(coalesce(c.relacl, acldefault(case c.relkind when 'S' then 's' else 'r' end::"char", c.relowner))) a
    where c.relkind in ('r', 'v', 'S') and c.relnamespace::regnamespace::text in ${OURS}
    union all
    select format('%s.%s %s', c.oid::regclass, a.attname, r) from pg_class c join pg_attribute a on a.attrelid = c.oid, unnest(a.attacl) r
    where c.relnamespace::regnamespace::text in ${OURS}
    union all
    select format('%s %s', p.oid::regprocedure, a) from pg_proc p, unnest(coalesce(p.proacl, acldefault('f', p.proowner))) a
    where p.pronamespace::regnamespace::text in ${OURS} order by 1;`,
  functions: `
    select format('%s %s', p.oid::regprocedure, md5(pg_get_functiondef(p.oid))) from pg_proc p
    where p.pronamespace::regnamespace::text in ${OURS} and p.prokind = 'f' order by 1;`,
  'indexes and limits': `
    select indexdef from pg_indexes where schemaname in ${OURS}
    union all
    select format('%s %s %s', conrelid::regclass, conname, pg_get_constraintdef(oid)) from pg_constraint
    where connamespace::regnamespace::text in ${OURS} order by 1;`,
};

export function compare(before, after) {
  return Object.keys(before).flatMap((part) => {
    const [old, now] = [before[part], after[part]].map((text) =>
      (text ?? '').split('\n').filter((line) => line !== ''),
    );
    if (old.length === 0) return [`${part}: there was nothing to compare`];
    const [kept, found] = [new Set(old), new Set(now)];
    return [
      ...old.filter((line) => !found.has(line)).map((line) => `${part}, missing: ${line}`),
      ...now.filter((line) => !kept.has(line)).map((line) => `${part}, new: ${line}`),
    ];
  });
}
