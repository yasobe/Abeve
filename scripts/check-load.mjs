// pnpm check:load: many people at once against the main queries. Needs Docker. Run it on demand, because
// the times depend on the computer. It works on a separate database that is created and removed here,
// so the local data is never touched, and it can only reach this computer.
import { spawnSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { findSlow, measure, signToken } from './lib/load.mjs';
import { hasDocker, startStack } from './lib/stack.mjs';

const DB = 'supabase_db_foundation';
const NAME = 'foundation_load';
const API = 'http://127.0.0.1:54391';
const PEOPLE = 2000;
const ITEMS_EACH = 50;
const SECONDS = 5;
const { load: limits } = JSON.parse(
  readFileSync(join(import.meta.dirname, 'budgets.json'), 'utf8'),
);

if (!hasDocker()) {
  console.error('Docker is not running.');
  process.exit(1);
}
startStack();

function docker(args, input) {
  const { status, stdout, stderr } = spawnSync('docker', args, {
    encoding: 'utf8',
    input,
    maxBuffer: 64 * 1024 * 1024,
  });
  if (status !== 0) throw new Error(`docker ${args.slice(0, 3).join(' ')} failed:\n${stderr}`);
  return stdout;
}
const sql = (text, database = NAME) =>
  docker(
    [
      ...['exec', '-i', DB, 'psql', '-U', 'supabase_admin', '-d', database],
      ...['-v', 'ON_ERROR_STOP=1', '-qAt'],
    ],
    text,
  );
function cleanUp() {
  spawnSync('docker', ['rm', '--force', NAME], { stdio: 'ignore' });
  sql(`drop database if exists ${NAME} with (force)`, 'postgres');
}

const id = (kind, n) => `${kind}0000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const secret = randomBytes(32).toString('hex');
const tokenOf = (n, aal = 'aal1') =>
  signToken(
    {
      ...{ role: 'authenticated', sub: id(1, n), session_id: id(2, n), aal },
      exp: Math.floor(Date.now() / 1000) + 3600,
    },
    secret,
  );
const tokens = Array.from({ length: PEOPLE }, (_, n) => tokenOf(n));
const admin = tokenOf(0, 'aal2');

/** Empty when the answer is what it should be. */
async function call(path, { token, body, method = body ? 'POST' : 'GET' } = {}) {
  const answer = await fetch(`${API}${path}`, {
    method,
    headers: {
      'content-type': 'application/json',
      prefer: 'return=representation',
      ...(token && { authorization: `Bearer ${token}` }),
    },
    ...(body && { body: JSON.stringify(body) }),
  });
  const text = await answer.text();
  if (!answer.ok) return `HTTP ${answer.status} ${text.slice(0, 200)}`;
  return text.length > 2 ? null : 'The answer is empty';
}

const someone = (person, turn) => tokens[(person * 37 + turn * 101) % PEOPLE];
const items = '/items?select=id,title,created_at&order=created_at.desc';
const QUERIES = {
  listItems: (person, turn) => call(items, { token: someone(person, turn) }),
  listItemsPage: (person, turn) =>
    call('/rpc/list_items', {
      token: someone(person, turn),
      body: { search: turn % 2 === 0 ? '' : 'load' },
    }),
  createItem: (person, turn) =>
    call('/items', { token: someone(person, turn), body: { title: 'From the load test' } }),
  readSettings: (person, turn) =>
    call('/user_settings?select=locale,push_enabled', { token: someone(person, turn) }),
  readStatus: () => call('/app_settings?select=key,value'),
  exportData: (person, turn) =>
    call('/rpc/export_my_data', { token: someone(person, turn), method: 'POST', body: {} }),
  adminListUsers: (_person, turn) =>
    call('/rpc/admin_list_users', {
      token: admin,
      body: { search: turn % 2 === 0 ? '' : `person-${turn}@`, page: 1 },
    }),
  adminReadLog: () => call('/rpc/admin_read_log', { token: admin, body: {} }),
};

let problems = [];
try {
  cleanUp();
  sql(`create database ${NAME}`, 'postgres');
  // The structure and the rules, without the data.
  docker([
    ...['exec', DB, 'sh', '-c'],
    `pg_dump -U supabase_admin --schema-only -n auth -n storage -n public -n private -n extensions postgres` +
      ` | grep -v '^CREATE SCHEMA public;' | psql -U supabase_admin -d ${NAME} -q -v ON_ERROR_STOP=1 >/dev/null`,
  ]);
  sql(`
    insert into auth.users (id, email, created_at)
      select format('10000000-0000-4000-8000-%s', lpad(n::text, 12, '0'))::uuid,
        format('person-%s@example.com', n), now() - n * interval '1 minute'
      from generate_series(0, ${PEOPLE - 1}) n;
    insert into auth.sessions (id, user_id, aal)
      select format('20000000-0000-4000-8000-%s', lpad(n::text, 12, '0'))::uuid,
        format('10000000-0000-4000-8000-%s', lpad(n::text, 12, '0'))::uuid,
        case when n = 0 then 'aal2'::auth.aal_level else 'aal1' end
      from generate_series(0, ${PEOPLE - 1}) n;
    insert into public.items (owner_id, title, created_at)
      select u.id, 'Item ' || n, now() - n * interval '1 hour'
      from auth.users u, generate_series(1, ${ITEMS_EACH}) n;
    insert into public.audit_log (actor_id, action, target_type)
      select u.id, 'user.view', 'users' from auth.users u, generate_series(1, 25);
    insert into auth.mfa_factors (id, user_id, factor_type, status, created_at, updated_at)
      values (gen_random_uuid(), '${id(1, 0)}', 'totp', 'verified', now() - interval '1 day', now());
    insert into public.user_roles (user_id, role) values ('${id(1, 0)}', 'admin');
    insert into public.app_settings (key, value, is_public) values ('sample', '1', true);
    analyze;
  `);
  const [original] = JSON.parse(docker(['inspect', 'supabase_rest_foundation']));
  const env = original.Config.Env.filter(
    (one) => !/^PGRST_(JWT_SECRET|DB_URI|DB_SCHEMAS)=/.test(one),
  );
  const uri = original.Config.Env.find((one) => one.startsWith('PGRST_DB_URI='));
  docker([
    ...['run', '--detach', '--rm', '--name', NAME, '--network', original.HostConfig.NetworkMode],
    ...['--publish', '127.0.0.1:54391:3000'],
    ...env.flatMap((one) => ['--env', one]),
    ...['--env', uri.replace(/\/postgres$/, `/${NAME}`)],
    ...['--env', `PGRST_JWT_SECRET=${secret}`, '--env', 'PGRST_DB_SCHEMAS=public'],
    original.Config.Image,
  ]);
  for (let i = 0; (await call('/app_settings?select=key').catch(String)) !== null; i++) {
    if (i === 60) throw new Error('The API server of the load test did not start');
    await new Promise((resolve) => setTimeout(resolve, 500));
  }

  console.log(
    `${PEOPLE} people with ${ITEMS_EACH} items each. ${SECONDS} seconds for each query.\n`,
  );
  for (const [name, ask] of Object.entries(QUERIES)) {
    const { people, slowMs } = limits[name];
    const result = await measure({ people, seconds: SECONDS, ask });
    console.log(
      `${name}: ${people} at once, ${result.perSecond} a second, ` +
        `half within ${result.middle} ms, 95% within ${result.slow} ms (limit ${slowMs})`,
    );
    problems.push(...findSlow(name, result, slowMs));
  }

  // Fast today can be a small table. The plan says if it stays fast when there are many more items.
  const plan = sql(`
    begin;
    select set_config('request.jwt.claims', '${JSON.stringify({ sub: id(1, 5), session_id: id(2, 5), role: 'authenticated' })}', true) is null;
    set local role authenticated;
    explain select id, title, created_at from public.items order by created_at desc;
    rollback;
  `);
  if (!plan.includes('items_owner_created_idx')) {
    problems.push(`listItems reads the whole table instead of its index:\n${plan}`);
  }
} catch (error) {
  problems.push(String(error));
} finally {
  cleanUp();
}
if (problems.length > 0) {
  console.error(`\nLOAD TEST FAILED\n- ${problems.join('\n- ')}`);
  process.exit(1);
}
console.log('\nLOAD TEST PASSED');
