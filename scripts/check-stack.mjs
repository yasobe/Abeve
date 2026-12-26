// pnpm check:stack: the checks that need the real Supabase, running on this computer with Docker.
import { spawnSync } from 'node:child_process';
import { hasDocker, startStack } from './lib/stack.mjs';

if (!hasDocker()) {
  console.error('Docker is not running. Start it, or run the other checks: pnpm verify');
  process.exit(1);
}
const stack = startStack();
const env = { ...process.env, TEST_DATABASE_URL: stack.databaseUrl };

const STEPS = [
  ['Access rules on the real database', '--filter', '@repo/db', 'test'],
  ['Database types are up to date', 'db:types', '--check'],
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
