// One command that runs every check: `pnpm verify`. Stops at the first failure.
// CI runs the same groups in parallel, for example `pnpm verify tests`, so both always check the same things.
import { spawnSync } from 'node:child_process';
import { preinstalledBrowser } from './lib/browser.mjs';
import { hasDocker } from './lib/stack.mjs';

// Fixed values, so the result never depends on a developer's private .env.local.
const env = {
  ...process.env,
  NEXT_PUBLIC_APP_ENV: 'development',
  NEXT_PUBLIC_SUPABASE_URL: '',
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: '',
  EXPO_PUBLIC_APP_ENV: 'development',
  EXPO_PUBLIC_SUPABASE_URL: '',
  EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY: '',
  // Tests never report anything to a service outside.
  NEXT_PUBLIC_SENTRY_DSN: '',
  EXPO_PUBLIC_SENTRY_DSN: '',
  EXPO_PUBLIC_POSTHOG_KEY: '',
  NEXT_TELEMETRY_DISABLED: '1',
  EXPO_NO_TELEMETRY: '1',
};

Object.assign(env, preinstalledBrowser());

const GROUPS = {
  quality: [
    ['Secrets and migrations', 'check:repo'],
    ['Formatting', 'format:check'],
    ['Code rules', 'lint'],
  ],
  types: [['Types', 'typecheck']],
  tests: [
    ['Guards and scripts', 'test:tools'],
    ['Unit and database tests', 'test'],
  ],
  build: [
    ['Builds (web, iOS, Android)', 'build'],
    ['Size of the app', 'check:size'],
    ...(env.PLAYWRIGHT_CHROMIUM_PATH
      ? []
      : [['Test browser', 'exec', 'playwright', 'install', 'chromium']]),
    ['Website and app in a real browser', 'e2e'],
  ],
  stack: [['Real Supabase on this computer', 'check:stack']],
};

const requested = process.argv.slice(2);
const unknown = requested.filter((name) => !Object.hasOwn(GROUPS, name));
if (unknown.length > 0) {
  console.error(`Unknown group: ${unknown.join(', ')}. Use: ${Object.keys(GROUPS).join(', ')}`);
  process.exit(1);
}
// Without Docker everything else still runs, and the last lines say what was not checked.
const skipped = requested.length === 0 && !hasDocker() ? ['stack'] : [];
const groups = requested.length > 0 ? requested : Object.keys(GROUPS);
const steps = groups.filter((name) => !skipped.includes(name)).flatMap((name) => GROUPS[name]);

const started = Date.now();
for (const [name, ...args] of steps) {
  console.log(`\n=== ${name} ===`);
  const { status } = spawnSync('pnpm', args, {
    stdio: 'inherit',
    env,
    shell: process.platform === 'win32',
  });
  if (status !== 0) {
    console.error(`\nVERIFY FAILED at: ${name}`);
    process.exit(1);
  }
}
console.log(`\nVERIFY PASSED: ${steps.map(([name]) => name).join(', ')}`);
if (skipped.length > 0) {
  console.warn('NOT CHECKED: Real Supabase on this computer. Docker is not running.');
}
console.log(`Time: ${Math.round((Date.now() - started) / 1000)}s`);
