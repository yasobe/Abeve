// pnpm check:stack: the checks that need the real Supabase, running on this computer with Docker.
import { spawnSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { preinstalledBrowser } from './lib/browser.mjs';
import { hasDocker, startStack } from './lib/stack.mjs';

if (!hasDocker()) {
  console.error('Docker is not running. Start it, or run the other checks: pnpm verify');
  process.exit(1);
}
const stack = startStack();
/**
 * Supabase limits attempts by network address only when it knows which header holds the address. In
 * the cloud it does. The local version does not say it, so nothing is limited. Tests of the limits use a
 * second sign-in server that knows the header.
 */
const limitedSignInUrl = await startSignIn('foundation_sign_in_limits', 54390, {
  GOTRUE_RATE_LIMIT_HEADER: 'X-Forwarded-For',
});
/**
 * And a third one that blocks robots, as after task 21 in docs/HUMAN-TASKS.md. LOCAL SUBSTITUTE: the
 * secret is not real, so tests never send it a proof. It would ask the service outside.
 */
const captchaSignInUrl = await startSignIn('foundation_sign_in_captcha', 54392, {
  GOTRUE_SECURITY_CAPTCHA_ENABLED: 'true',
  GOTRUE_SECURITY_CAPTCHA_PROVIDER: 'turnstile',
  GOTRUE_SECURITY_CAPTCHA_SECRET: 'not-a-real-secret',
});

// Public values of the copy on this computer. They are the same everywhere and open nothing else.
const env = {
  ...process.env,
  ...preinstalledBrowser(),
  TEST_DATABASE_URL: stack.databaseUrl,
  STACK_API_URL: stack.apiUrl,
  STACK_PUBLISHABLE_KEY: stack.publishableKey,
  STACK_MAIL_URL: stack.mailUrl,
  STACK_LIMITED_SIGN_IN_URL: limitedSignInUrl,
  STACK_CAPTCHA_SIGN_IN_URL: captchaSignInUrl,
  NEXT_PUBLIC_APP_ENV: 'development',
  NEXT_PUBLIC_SUPABASE_URL: stack.apiUrl,
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: stack.publishableKey,
  EXPO_PUBLIC_APP_ENV: 'development',
  EXPO_PUBLIC_SUPABASE_URL: stack.apiUrl,
  EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY: stack.publishableKey,
  // Tests never report anything to a service outside.
  NEXT_PUBLIC_SENTRY_DSN: '',
  EXPO_PUBLIC_SENTRY_DSN: '',
  EXPO_PUBLIC_POSTHOG_KEY: '',
  // Only for the server. e2e/stack/web-secrets.spec.ts checks that no visitor receives them.
  SUPABASE_SECRET_KEY: stack.localSecretKey,
  CRON_SECRET: randomBytes(32).toString('hex'),
  WEBHOOK_SECRET_EXAMPLE: `whsec_${randomBytes(32).toString('base64')}`,
  EMAIL_PROVIDER: 'local',
  PUSH_PROVIDER: 'local',
  LOCAL_MAIL_URL: stack.mailUrl,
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
  [
    'Accounts and background work from start to end',
    'exec',
    'playwright',
    'test',
    '-c',
    'playwright.stack.config.ts',
  ],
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

/** Another sign-in server, with the same version, settings and data, plus what is in `extra`. */
async function startSignIn(name, port, extra) {
  const docker = (...args) => spawnSync('docker', args, { encoding: 'utf8' });
  const [original] = JSON.parse(docker('inspect', 'supabase_auth_foundation').stdout);
  // Always a new one, because it counts attempts in memory.
  docker('rm', '--force', name);
  const { status, stderr } = docker(
    ...['run', '--detach', '--rm', '--name', name, '--network', original.HostConfig.NetworkMode],
    ...['--publish', `127.0.0.1:${port}:9999`],
    ...original.Config.Env.flatMap((value) => ['--env', value]),
    ...Object.entries(extra).flatMap(([key, value]) => ['--env', `${key}=${value}`]),
    ...[original.Config.Image, ...original.Config.Cmd],
  );
  const url = `http://127.0.0.1:${port}`;
  if (status === 0) {
    process.on('exit', () => docker('rm', '--force', name));
    for (let i = 0; i < 60; i++) {
      if ((await fetch(`${url}/health`).catch(() => null))?.ok) return url;
      await new Promise((resolve) => setTimeout(resolve, 500));
    }
  }
  console.error(`The sign-in server ${name} did not start\n${stderr}`);
  process.exit(1);
}
