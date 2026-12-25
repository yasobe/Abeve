// Scans files for secrets. By default every file in git, with --staged only what is about to be committed.
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { findSecrets, isSecretFile } from './lib/secrets.mjs';

// Checked and known to be fake. Each entry allows one exact line, so any edit to it is scanned again.
// This one is the default token of the local test server in tests/shaar.
const KNOWN_FAKE_LINES = new Set([
  '0ba28fd74e107f88579c05d81f491ffd1ec3f20fbd33a483e707369b7510f2b1',
]);
const lineHash = (line) => createHash('sha256').update(line.trim()).digest('hex');

const root = join(import.meta.dirname, '..');
const staged = process.argv.includes('--staged');

const git = (...args) =>
  execFileSync('git', args, { cwd: root, encoding: 'utf8', maxBuffer: 256 * 1024 * 1024 });

const files = (
  staged
    ? git('diff', '--cached', '--name-only', '--diff-filter=ACMR', '-z')
    : git('ls-files', '--cached', '--others', '--exclude-standard', '-z')
)
  .split('\0')
  .filter(Boolean);

const problems = [];
for (const file of files) {
  if (isSecretFile(file)) {
    problems.push(`${file}: this kind of file must not be in git`);
    continue;
  }
  if (!staged && !existsSync(join(root, file))) continue;
  const text = staged ? git('show', `:${file}`) : readFileSync(join(root, file), 'utf8');
  if (text.includes('\0')) continue; // binary
  const lines = text.split('\n');
  for (const { kind, line } of findSecrets(text)) {
    if (!KNOWN_FAKE_LINES.has(lineHash(lines[line - 1]))) problems.push(`${file}:${line}: ${kind}`);
  }
}

if (problems.length > 0) {
  console.error(`Possible secrets (values are hidden on purpose):\n- ${problems.join('\n- ')}`);
  console.error('Remove them. If a real secret was ever committed, replace it at the provider.');
  process.exit(1);
}
console.log(`Secrets: none found in ${files.length} files`);
