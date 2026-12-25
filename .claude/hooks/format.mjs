// After Edit and Write: format the file. Files listed in .prettierignore stay as they are.
import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { inRoot, readInput, repoPath, root } from './lib.mjs';

const { tool_input: input, cwd } = readInput();
const path = repoPath(input.file_path ?? '', cwd);
const prettier = inRoot('node_modules/prettier/bin/prettier.cjs');

if (!path.startsWith('..') && existsSync(inRoot(path)) && existsSync(prettier)) {
  const { status, stderr } = spawnSync(
    process.execPath,
    [prettier, '--write', '--ignore-unknown', '--log-level', 'error', path],
    { cwd: root, encoding: 'utf8' },
  );
  if (status !== 0) {
    console.error(`Could not format ${path}. It probably has a syntax error:\n${stderr}`);
    process.exit(2);
  }
}
