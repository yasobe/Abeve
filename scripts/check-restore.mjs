// pnpm check:restore: the restore drill of docs/backup.md, on this computer only. Needs Docker.
// It makes a backup of the local Supabase, restores it into a second and empty one, compares both, runs
// the tests of the access rules there, and signs in as a person who came back. Then it removes the copy.
import { spawnSync } from 'node:child_process';
import { createHash, randomUUID } from 'node:crypto';
import {
  cpSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { compare, extractCustom, FINGERPRINT, RESET_PRIVILEGES } from './lib/restore.mjs';
import { hasDocker, runSupabase as supabase, startStack, UNUSED } from './lib/stack.mjs';

if (!hasDocker()) {
  console.error('Docker is not running.');
  process.exit(1);
}
const root = join(import.meta.dirname, '..');
const COPY = 'foundation_restore';
const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3, 4]);
const folder = mkdtempSync(join(tmpdir(), 'restore-drill-'));
const started = Date.now();
const say = (text) => console.log(`${Math.round((Date.now() - started) / 1000)}s  ${text}`);
const must = (isTrue, problem) => {
  if (!isTrue) throw new Error(problem);
};

const source = startStack();
const psql = (project, args, input) => {
  const { status, stdout, stderr } = spawnSync(
    'docker',
    [
      ...['exec', '-i', `supabase_db_${project}`, 'psql', '-U', 'postgres', '-d', 'postgres'],
      ...['-v', 'ON_ERROR_STOP=1', '-qAt', ...args],
    ],
    { encoding: 'utf8', input, maxBuffer: 256 * 1024 * 1024 },
  );
  must(status === 0, `psql in ${project} failed:\n${stderr}`);
  return stdout;
};
const fingerprint = (project) =>
  Object.fromEntries(
    Object.entries(FINGERPRINT).map(([name, query]) => [name, psql(project, [], query)]),
  );

async function api(stack, path, { key = stack.localSecretKey, token = key, body, ...rest } = {}) {
  const answer = await fetch(`${stack.apiUrl}${path}`, {
    method: body === undefined ? 'GET' : 'POST',
    headers: { apikey: key, authorization: `Bearer ${token}`, ...rest.headers },
    ...(body !== undefined && { body }),
  });
  must(answer.ok, `${path} answered ${answer.status}: ${await answer.clone().text()}`);
  return answer;
}
const json = { headers: { 'content-type': 'application/json' } };

let drillUser;
let drillFile;
try {
  // One person with an item and a file, so there is something to look for in every part.
  const email = `restore-${randomUUID()}@example.com`;
  drillUser = await (
    await api(source, '/auth/v1/admin/users', {
      ...json,
      body: JSON.stringify({ email, email_confirm: true }),
    })
  ).json();
  psql('foundation', [
    '-c',
    `insert into public.items (owner_id, title) values ('${drillUser.id}', 'Came back from a backup')`,
  ]);
  drillFile = `${drillUser.id}/${randomUUID()}.png`;
  await api(source, `/storage/v1/object/user-files/${drillFile}`, {
    headers: { 'content-type': 'image/png' },
    body: PNG,
  });
  say('The local Supabase has data, a person, an item and a file');

  const at = (name) => join(folder, name);
  supabase('db', 'dump', '-f', at('roles.sql'), '--role-only');
  supabase('db', 'dump', '-f', at('schema.sql'));
  supabase(
    ...['db', 'dump', '-f', at('data.sql'), '--use-copy', '--data-only'],
    ...['-x', 'storage.buckets_vectors', '-x', 'storage.vector_indexes'],
    ...['-x', 'storage.buckets_analytics'],
  );
  supabase('db', 'dump', '-f', at('auth_storage.sql'), '--schema', 'auth,storage');
  mkdirSync(at('files'));
  supabase('storage', 'cp', '-r', 'ss:///user-files', at('files'), '--experimental');
  const before = fingerprint('foundation');
  const names = readdirSync(folder, { recursive: true });
  const bytes = names
    .map((name) => join(folder, name))
    .filter((path) => /\.\w+$/.test(path))
    .reduce((total, path) => total + readFileSync(path).length, 0);
  say(`Backup made: ${names.length} files, ${Math.round(bytes / 1000)} kB`);

  // Empty: the same settings, other ports, and no migrations. Everything has to come from the backup.
  mkdirSync(at('empty/supabase'), { recursive: true });
  cpSync(join(root, 'supabase/templates'), at('empty/supabase/templates'), { recursive: true });
  const port = (n) => 55320 + n;
  const settings = readFileSync(join(root, 'supabase/config.jsonc'), 'utf8')
    .replace('"project_id": "foundation"', `"project_id": "${COPY}"`)
    .replace('"api": {', `"api": { "port": ${port(1)},`)
    .replace(
      '"db": {',
      `"db": { "port": ${port(2)}, "shadow_port": ${port(0)}, "seed": { "enabled": false },`,
    )
    .replace(/\}\s*$/, `, "local_smtp": { "port": ${port(4)} } }`)
    .replace(/,(\s*),/g, ',$1');
  writeFileSync(at('empty/supabase/config.jsonc'), settings);
  supabase('start', '-x', UNUSED, '--workdir', at('empty'));
  must(
    psql(COPY, [
      '-c',
      `select count(*) from pg_tables where schemaname in ('public', 'private')`,
    ]).trim() === '0',
    'The second Supabase is not empty, so the drill would prove nothing',
  );
  say('A second, empty Supabase is running');

  const read = (name) => readFileSync(at(name), 'utf8');
  psql(
    COPY,
    ['--single-transaction'],
    [
      ...[RESET_PRIVILEGES, read('roles.sql'), read('schema.sql')],
      ...['set session_replication_role = replica;', read('data.sql')],
    ].join('\n'),
  );
  psql(COPY, ['--single-transaction'], extractCustom(read('auth_storage.sql')));
  say('Restored');

  const problems = compare(before, fingerprint(COPY));
  must(problems.length === 0, `The copy is different:\n- ${problems.join('\n- ')}`);
  say(`The same: ${Object.keys(FINGERPRINT).join(', ')}`);

  const status = JSON.parse(supabase('status', '--output', 'json', '--workdir', at('empty')));
  const copy = {
    ...{ apiUrl: status.API_URL, localSecretKey: status.SECRET_KEY },
    ...{ publishableKey: status.PUBLISHABLE_KEY, mailUrl: status.MAILPIT_URL },
  };
  // The rows of the files came back with the data. This puts the content behind them.
  const kept = readdirSync(at('files'), { recursive: true }).filter((name) =>
    name.endsWith('.png'),
  );
  for (const name of kept) {
    const path = name.replaceAll('\\', '/').replace(/^user-files\//, '');
    await api(copy, `/storage/v1/object/user-files/${path}`, {
      headers: { 'content-type': 'image/png', 'x-upsert': 'true' },
      body: readFileSync(join(at('files'), name)),
    });
  }

  // On this computer the sign-in server may start before the server that gives it the text of the mails.
  spawnSync('docker', ['restart', `supabase_auth_${COPY}`], { stdio: 'ignore' });
  for (let i = 0; i < 60; i++) {
    if (
      (
        await fetch(`${copy.apiUrl}/auth/v1/health`, {
          headers: { apikey: copy.publishableKey },
        }).catch(() => null)
      )?.ok
    )
      break;
    await new Promise((resolve) => setTimeout(resolve, 500));
  }

  // As the person: the code from the mail, their item and their file.
  const guest = { key: copy.publishableKey, ...json };
  await api(copy, '/auth/v1/otp', {
    ...guest,
    body: JSON.stringify({ email, create_user: false }),
  });
  let text = '';
  for (let i = 0; i < 20 && text === ''; i++) {
    await new Promise((resolve) => setTimeout(resolve, 250));
    const search = await fetch(
      `${copy.mailUrl}/api/v1/search?query=${encodeURIComponent(`to:${email}`)}`,
    );
    const [message] = (await search.json()).messages;
    if (message)
      text = (await (await fetch(`${copy.mailUrl}/api/v1/message/${message.ID}`)).json()).Text;
  }
  const code = /\b\d{8}\b/.exec(text)?.[0];
  must(code !== undefined, 'No code arrived for the person who came back');
  const session = await (
    await api(copy, '/auth/v1/verify', {
      ...guest,
      body: JSON.stringify({ email, token: code, type: 'email' }),
    })
  ).json();
  const person = { key: copy.publishableKey, token: session.access_token };
  must(session.user.id === drillUser.id, 'Another account was opened');
  const items = await (await api(copy, '/rest/v1/items?select=title', person)).json();
  must(
    items.length === 1 && items[0].title === 'Came back from a backup',
    `Wrong items came back: ${JSON.stringify(items)}`,
  );
  const picture = await api(copy, `/storage/v1/object/user-files/${drillFile}`, person);
  const hash = (data) => createHash('sha256').update(data).digest('hex');
  must(
    hash(Buffer.from(await picture.arrayBuffer())) === hash(PNG),
    'The content of the file is different',
  );
  say('A person signed in on the copy, and found the item and the file');

  const { status: tests } = spawnSync('pnpm', ['--filter', '@repo/db', 'test'], {
    cwd: root,
    stdio: 'inherit',
    env: { ...process.env, TEST_DATABASE_URL: status.DB_URL },
    shell: process.platform === 'win32',
  });
  must(tests === 0, 'The access rules on the copy do not pass their tests');
  say('RESTORE DRILL PASSED');
} catch (error) {
  console.error(`\nRESTORE DRILL FAILED\n${error.message}`);
  process.exitCode = 1;
} finally {
  // Only what this script made: the copy, the person of the drill, and the backup, which holds sessions.
  try {
    supabase('stop', '--project-id', COPY, '--no-backup');
  } catch {
    // It fails when the copy never started.
  }
  if (drillFile) {
    // The database refuses to forget a file by itself. The server also removes the content.
    await fetch(`${source.apiUrl}/storage/v1/object/user-files/${drillFile}`, {
      method: 'DELETE',
      headers: {
        apikey: source.localSecretKey,
        authorization: `Bearer ${source.localSecretKey}`,
      },
    });
  }
  if (drillUser) psql('foundation', ['-c', `delete from auth.users where id = '${drillUser.id}'`]);
  rmSync(folder, { recursive: true, force: true });
}
