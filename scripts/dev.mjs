// One command to run everything: `pnpm dev`.
// Creates missing .env.local files from the examples, then starts the web and mobile apps.
import { spawn } from 'node:child_process';
import { constants, copyFileSync, existsSync } from 'node:fs';

for (const app of ['apps/web', 'apps/mobile']) {
  if (existsSync(`${app}/.env.local`)) continue;
  // COPYFILE_EXCL: never overwrite real values.
  copyFileSync(`${app}/.env.example`, `${app}/.env.local`, constants.COPYFILE_EXCL);
  console.log(`Created ${app}/.env.local from the example.`);
}

console.log('\nWebsite and dashboard: http://localhost:3000');
console.log('Mobile app in the browser: http://localhost:8081');
console.log('Mobile app on a phone: run `pnpm --filter @repo/mobile dev` and scan the QR code.\n');

const child = spawn(
  'pnpm',
  ['--parallel', '--filter', '@repo/web', '--filter', '@repo/mobile', 'run', 'dev'],
  { stdio: 'inherit', shell: process.platform === 'win32' },
);
child.on('exit', (code) => process.exit(code ?? 1));
