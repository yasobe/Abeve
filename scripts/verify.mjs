// One command that runs every check: `pnpm verify`. Stops at the first failure.
import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';

// Fixed values, so the result never depends on a developer's private .env.local.
const env = {
  ...process.env,
  NEXT_PUBLIC_APP_ENV: 'development',
  NEXT_PUBLIC_SUPABASE_URL: '',
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: '',
  EXPO_PUBLIC_APP_ENV: 'development',
  EXPO_PUBLIC_SUPABASE_URL: '',
  EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY: '',
  NEXT_TELEMETRY_DISABLED: '1',
  EXPO_NO_TELEMETRY: '1',
};

const PREINSTALLED_CHROMIUM = '/opt/pw-browsers/chromium';
if (!env.PLAYWRIGHT_CHROMIUM_PATH && existsSync(PREINSTALLED_CHROMIUM)) {
  env.PLAYWRIGHT_CHROMIUM_PATH = PREINSTALLED_CHROMIUM;
}

const steps = [
  ['Secrets and migrations', 'check:repo'],
  ['Formatting', 'format:check'],
  ['Code rules', 'lint'],
  ['Types', 'typecheck'],
  ['Guards and scripts', 'test:tools'],
  ['Unit and database tests', 'test'],
  ['Builds (web, iOS, Android)', 'build'],
  ...(env.PLAYWRIGHT_CHROMIUM_PATH
    ? []
    : [['Test browser', 'exec', 'playwright', 'install', 'chromium']]),
  ['Website and app in a real browser', 'e2e'],
];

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
console.log(`Time: ${Math.round((Date.now() - started) / 1000)}s`);
