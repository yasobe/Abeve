import type { Queries } from './database';

/** Schemas that Supabase or Postgres manage. Everything else is ours, and must follow the rules. */
const MANAGED_SCHEMAS = `
  '^(pg_.*|information_schema|auth|storage|realtime|_realtime|extensions|graphql|graphql_public|vault|net|cron|pgbouncer|supabase_functions|supabase_migrations|_analytics|_supavisor)$'
`;

/** Exactly this, and not a longer condition that also lets others in. */
const OPEN_SESSION = `'( SELECT private.has_open_session() AS has_open_session)'`;

/**
 * Functions that people may call. A new function is open to everyone in Postgres unless a migration
 * closes it, so each one is listed here on purpose.
 */
const CALLABLE: Record<string, readonly string[]> = {
  anon: [],
  authenticated: [
    'private.has_open_session',
    'private.is_admin',
    'private.my_sign_in_data',
    'public.admin_get_user',
    'public.admin_list_jobs',
    'public.admin_list_users',
    'public.admin_read_log',
    'public.admin_retry_job',
    'public.admin_set_blocked',
    'public.delete_my_account',
    'public.export_my_data',
    'public.is_admin',
    'public.list_items',
    'public.my_file_use',
    'public.register_device',
  ],
};

/** Finds tables, views, functions and policies that would let someone around the access rules. */
export async function findAccessProblems(db: Queries): Promise<string[]> {
  const problems: string[] = [];
  const add = async (label: string, sql: string) => {
    const { rows } = await db.query<{ name: string }>(sql);
    problems.push(...rows.map(({ name }) => `${name}: ${label}`));
  };

  await add(
    'row level security is off',
    `select format('%s.%s', n.nspname, c.relname) as name
     from pg_class c join pg_namespace n on n.oid = c.relnamespace
     where c.relkind in ('r', 'p') and not c.relrowsecurity and n.nspname !~ ${MANAGED_SCHEMAS}
     order by 1`,
  );
  await add(
    'a view ignores the access rules of its tables unless it has security_invoker = true',
    `select format('%s.%s', n.nspname, c.relname) as name
     from pg_class c join pg_namespace n on n.oid = c.relnamespace
     where n.nspname !~ ${MANAGED_SCHEMAS}
       and (c.relkind in ('m', 'f')
         or (c.relkind = 'v' and not coalesce(c.reloptions::text ~ 'security_invoker=(true|on)', false)))
     order by 1`,
  );
  await add(
    'visitors or users have a right that ignores row level security',
    `select format('%s.%s %s %s', n.nspname, c.relname, r.role, p.privilege) as name
     from pg_class c join pg_namespace n on n.oid = c.relnamespace,
       (values ('anon'), ('authenticated')) r (role),
       (values ('TRUNCATE'), ('REFERENCES'), ('TRIGGER')) p (privilege)
     where c.relkind in ('r', 'p', 'v') and n.nspname !~ ${MANAGED_SCHEMAS}
       and has_table_privilege(r.role, c.oid, p.privilege)
     order by 1`,
  );
  await add(
    'visitors or users can change the numbering of a table',
    `select format('%s.%s %s', n.nspname, c.relname, r.role) as name
     from pg_class c join pg_namespace n on n.oid = c.relnamespace,
       (values ('anon'), ('authenticated')) r (role)
     where c.relkind = 'S' and n.nspname !~ ${MANAGED_SCHEMAS}
       and has_sequence_privilege(r.role, c.oid, 'USAGE, UPDATE')
     order by 1`,
  );
  await add(
    'a policy must name the role it is for',
    `select format('%s.%s "%s"', schemaname, tablename, policyname) as name
     from pg_policies where schemaname !~ ${MANAGED_SCHEMAS} and 'public' = any (roles::text[])
     order by 1`,
  );
  await add(
    'people who signed out still reach this table, because it has no "session is open" policy',
    `select format('public.%s', c.relname) as name
     from pg_class c
     where c.relnamespace = 'public'::regnamespace and c.relkind in ('r', 'p')
       and has_any_column_privilege('authenticated', c.oid, 'SELECT')
       and exists (
         select 1 from pg_constraint f
         where f.conrelid = c.oid and f.contype = 'f' and f.confrelid = 'auth.users'::regclass
       )
       and not exists (
         select 1 from pg_policy p
         where p.polrelid = c.oid and not p.polpermissive and p.polcmd = '*'
           and pg_get_expr(p.polqual, p.polrelid) = ${OPEN_SESSION}
           and coalesce(pg_get_expr(p.polwithcheck, p.polrelid), ${OPEN_SESSION}) = ${OPEN_SESSION}
       )
     order by 1`,
  );
  await add(
    `a security definer function needs "set search_path = ''"`,
    `select format('%s.%s', n.nspname, p.proname) as name
     from pg_proc p join pg_namespace n on n.oid = p.pronamespace
     where p.prosecdef and n.nspname !~ ${MANAGED_SCHEMAS}
       and not coalesce('search_path=""' = any (p.proconfig), false)
     order by 1`,
  );
  for (const [role, allowed] of Object.entries(CALLABLE)) {
    const list = allowed.map((name) => `'${name}'`).join(', ') || '';
    await add(
      `${role} may call this function, but it is not listed in access-rules.ts`,
      `select format('%s.%s', n.nspname, p.proname) as name
       from pg_proc p join pg_namespace n on n.oid = p.pronamespace
       where n.nspname !~ ${MANAGED_SCHEMAS}
         and has_schema_privilege('${role}', n.oid, 'USAGE')
         and has_function_privilege('${role}', p.oid, 'EXECUTE')
         and format('%s.%s', n.nspname, p.proname) <> all (array[${list}]::text[])
       order by 1`,
    );
  }
  return problems;
}
