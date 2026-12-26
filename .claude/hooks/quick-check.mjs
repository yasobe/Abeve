// Before Claude finishes: a fast check of this work, committed or not. The full one is `pnpm verify`.
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { block, readInput, root } from './lib.mjs';

const { stop_hook_active: alreadyRetried } = readInput();

const run = (command, args) =>
  spawnSync(command, args, { cwd: root, encoding: 'utf8', shell: process.platform === 'win32' });
const git = (...args) => run('git', args).stdout?.trim() ?? '';

const isClean = git('status', '--porcelain') === '';
const commit = git('rev-parse', 'HEAD');
// Kept inside .git, so it is never committed.
const passedFile = resolve(root, git('rev-parse', '--git-path', 'quick-check-passed'));
const lastPassed = existsSync(passedFile) ? readFileSync(passedFile, 'utf8') : '';
const isMerged =
  git('branch', '-r', '--contains', commit, '--list', 'origin/claude/tick-futures-app') !== '';
if (isClean && commit !== '' && (commit === lastPassed || isMerged)) process.exit(0);

const { status, stdout, stderr, error } = run('pnpm', ['--silent', 'check:quick']);
if (status === 0) {
  if (isClean) writeFileSync(passedFile, commit);
  process.exit(0);
}

const output = `${stdout ?? ''}${stderr ?? ''}${error?.message ?? ''}`
  .trim()
  .split('\n')
  .slice(-40)
  .join('\n');
if (alreadyRetried) {
  // Do not loop forever. Tell the user the work is not clean.
  console.log(JSON.stringify({ systemMessage: `Quick check still fails:\n${output}` }));
  process.exit(0);
}
block(`Not done yet: the quick check failed. Fix the cause, do not weaken the check.\n${output}`);
