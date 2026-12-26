import { readFileSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';

export const root = resolve(import.meta.dirname, '../..');

export function readInput() {
  return JSON.parse(readFileSync(0, 'utf8'));
}

/** Exit code 2 is the only one that blocks. The message is shown to Claude. */
export function block(message) {
  console.error(message);
  process.exit(2);
}

/** Path from the repository root, with forward slashes. */
export function repoPath(path, cwd = root) {
  return relative(root, resolve(cwd, path)).split('\\').join('/');
}

export const inRoot = (path) => join(root, path);
