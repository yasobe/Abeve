// Before Claude finishes: a fast check of uncommitted work. The full one is `pnpm verify`.
import { spawnSync } from 'node:child_process';
import { block, readInput, root } from './lib.mjs';

const { stop_hook_active: alreadyRetried } = readInput();

const run = (command, args) => spawnSync(command, args, { cwd: root, encoding: 'utf8' });

const changes = run('git', ['status', '--porcelain']);
if (changes.status === 0 && changes.stdout.trim() === '') process.exit(0);

const { status, stdout, stderr } = run('pnpm', ['--silent', 'check:quick']);
if (status === 0) process.exit(0);

const output = `${stdout ?? ''}${stderr ?? ''}`.trim().split('\n').slice(-40).join('\n');
if (alreadyRetried) {
  // Do not loop forever. Tell the user the work is not clean.
  console.log(JSON.stringify({ systemMessage: `Quick check still fails:\n${output}` }));
  process.exit(0);
}
block(`Not done yet: the quick check failed. Fix the cause, do not weaken the check.\n${output}`);
