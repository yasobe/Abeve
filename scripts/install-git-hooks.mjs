// `pnpm install` runs this. It points git at .githooks, in this clone only.
import { spawnSync } from 'node:child_process';
import { join } from 'node:path';

const HOOKS = '.githooks';
const git = (...args) =>
  spawnSync('git', args, { cwd: join(import.meta.dirname, '..'), encoding: 'utf8' });

const current = git('config', '--local', 'core.hooksPath').stdout?.trim() ?? '';
if (git('rev-parse', '--git-dir').status !== 0) {
  console.log('Git hooks: skipped, this is not a git repository');
} else if (current !== '' && current !== HOOKS) {
  console.warn(`Git hooks: not installed, core.hooksPath is already "${current}"`);
} else {
  const { status, stderr } = git('config', '--local', 'core.hooksPath', HOOKS);
  if (status !== 0) {
    console.error(`Git hooks: could not be installed\n${stderr}`);
    process.exit(1);
  }
}
