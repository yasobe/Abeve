// The real Supabase, on this computer only. Needs Docker. Data stays between runs.
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const root = join(import.meta.dirname, '../..');
// Not used by anything here. Leaving them out saves time and memory.
export const UNUSED = 'realtime,imgproxy,studio,edge-runtime,logflare,vector,supavisor';

export const hasDocker = () => spawnSync('docker', ['info'], { stdio: 'ignore' }).status === 0;

/** Runs the Supabase command line tool and returns what it printed. */
export function runSupabase(...args) {
  const { status, stdout, stderr } = spawnSync(
    'pnpm',
    ['--silent', '--filter', '@repo/db', 'exec', 'supabase', ...args],
    {
      cwd: root,
      // The tool reports its use to a service outside, and nothing here does that.
      env: { ...process.env, SUPABASE_TELEMETRY_DISABLED: '1' },
      encoding: 'utf8',
      maxBuffer: 64 * 1024 * 1024,
      shell: process.platform === 'win32',
    },
  );
  if (status !== 0) {
    const reason = `${stderr}\n${stdout}`
      .split('\n')
      .filter((line) => !line.startsWith('Downloading: '));
    throw new Error(`supabase ${args.join(' ')} failed:\n${reason.join('\n')}`);
  }
  return stdout;
}

/** The same, and stops the script if it fails. */
export function supabase(...args) {
  try {
    return runSupabase(...args);
  } catch (error) {
    console.error(error.message);
    process.exit(1);
  }
}

/** Changes when the settings or the mail templates change, because they are read only at the start. */
function settingsHash() {
  const templates = join(root, 'supabase/templates');
  const files = [
    join(root, 'supabase/config.jsonc'),
    ...(existsSync(templates) ? readdirSync(templates).map((name) => join(templates, name)) : []),
  ];
  const hash = createHash('sha256');
  for (const file of files) hash.update(readFileSync(file));
  return hash.digest('hex');
}

/** Starts Supabase if needed, applies new migrations, and returns its local addresses and keys. */
export function startStack() {
  // Outside the repository, because every copy of it on this computer uses the same Supabase.
  const marker = join(tmpdir(), 'supabase-foundation-settings');
  const settings = settingsHash();
  if (!existsSync(marker) || readFileSync(marker, 'utf8') !== settings) {
    // Keeps the data. Only the settings are read again.
    supabase('stop');
  }
  supabase('start', '-x', UNUSED);
  supabase('migration', 'up');
  writeFileSync(marker, settings);

  const status = JSON.parse(supabase('status', '--output', 'json'));
  return {
    databaseUrl: status.DB_URL,
    apiUrl: status.API_URL,
    publishableKey: status.PUBLISHABLE_KEY,
    // A fixed key that is the same on every computer. It opens nothing but this local copy.
    localSecretKey: status.SECRET_KEY,
    mailUrl: status.MAILPIT_URL,
  };
}
