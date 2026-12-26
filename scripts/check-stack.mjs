// pnpm check:stack: the checks that need the real Supabase, running on this computer with Docker.
import { spawnSync } from 'node:child_process';
import { preinstalledBrowser } from './lib/browser.mjs';
import { hasDocker, startStack } from './lib/stack.mjs';

if (!hasDocker()) {
  console.error('Docker is not running. Start it, or run the other checks: pnpm verify');
  process.exit(1);
}
const stack = startStack();
await restartSignIn();

// Public values of the copy on this computer. They are the same everywhere and open nothing else.
const env = {
  ...process.env,
  ...preinstalledBrowser(),
  TEST_DATABASE_URL: stack.databaseUrl,
  STACK_API_URL: stack.apiUrl,
  STACK_PUBLISHABLE_KEY: stack.publishableKey,
  STACK_MAIL_URL: stack.mailUrl,
  NEXT_PUBLIC_APP_ENV: 'development',
  NEXT_PUBLIC_SUPABASE_URL: stack.apiUrl,
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: stack.publishableKey,
  EXPO_PUBLIC_APP_ENV: 'development',
  EXPO_PUBLIC_SUPABASE_URL: stack.apiUrl,
  EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY: stack.publishableKey,
  NEXT_TELEMETRY_DISABLED: '1',
  EXPO_NO_TELEMETRY: '1',
};

const exportApp = ['expo', 'export', '--platform', 'web', '--output-dir', '.expo/stack', '--clear'];
const STEPS = [
  ['Access rules on the real database', '--filter', '@repo/db', 'test'],
  ['Database types are up to date', 'db:types', '--check'],
  ['Website, connected to the local Supabase', '--filter', '@repo/web', 'build'],
  ['App, connected to the local Supabase', '--filter', '@repo/mobile', 'exec', ...exportApp],
  ...(env.PLAYWRIGHT_CHROMIUM_PATH
    ? []
    : [['Test browser', 'exec', 'playwright', 'install', 'chromium']]),
  ['Accounts from start to end', 'exec', 'playwright', 'test', '-c', 'playwright.stack.config.ts'],
];

for (const [name, ...args] of STEPS) {
  console.log(`\n--- ${name} ---`);
  const { status } = spawnSync('pnpm', args, {
    stdio: 'inherit',
    env,
    shell: process.platform === 'win32',
  });
  if (status !== 0) {
    console.error(`\nFailed at: ${name}`);
    process.exit(1);
  }
}

/** The sign-in server counts attempts in memory, and one of the tests uses them all up. */
async function restartSignIn() {
  spawnSync('docker', ['restart', 'supabase_auth_foundation'], { stdio: 'ignore' });
  for (let i = 0; i < 60; i++) {
    const answer = await fetch(`${stack.apiUrl}/auth/v1/health`, {
      headers: { apikey: stack.publishableKey },
    }).catch(() => null);
    if (answer?.ok) return;
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  console.error('The sign-in server did not start');
  process.exit(1);
}
