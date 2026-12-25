// pnpm db:check                Fails if a migration that already ran was changed or deleted.
// pnpm db:mark-applied <file>  Records that a migration ran. Run it right after applying it.
import { execFileSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { basename, join } from 'node:path';
import {
  APPLIED_FILE,
  checksum,
  findProblems,
  listMigrations,
  readApplied,
} from './lib/migrations.mjs';

const root = join(import.meta.dirname, '..');
const [command, file] = process.argv.slice(2);

/** applied.json from the branch we merge into. CI sets BASE_REF, so a pull request cannot rewrite history. */
function readBase() {
  const ref = process.env.BASE_REF;
  if (!ref) return {};
  const git = (...args) =>
    execFileSync('git', args, {
      cwd: root,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'inherit'],
    });
  // Fails loudly when the ref is missing. An absent file only means the base has no migrations yet.
  if (git('ls-tree', '--name-only', ref, '--', APPLIED_FILE).trim() === '') return {};
  return JSON.parse(git('show', `${ref}:${APPLIED_FILE}`));
}

if (command === 'mark-applied') {
  const name = basename(file ?? '');
  if (!listMigrations(root).includes(name)) {
    console.error('Usage: pnpm db:mark-applied <file name from supabase/migrations>');
    process.exit(1);
  }
  const applied = readApplied(root);
  if (name in applied) {
    console.error(`${name} is already recorded. Nothing changed.`);
    process.exit(1);
  }
  applied[name] = checksum(root, name);
  writeFileSync(join(root, APPLIED_FILE), `${JSON.stringify(applied, null, 2)}\n`);
  console.log(`Recorded ${name}. It can no longer be edited.`);
} else {
  const problems = findProblems(root, readBase());
  if (problems.length > 0) {
    console.error(`Migration problems:\n- ${problems.join('\n- ')}`);
    console.error('Restore the original file and write a new migration instead.');
    process.exit(1);
  }
  console.log('Migrations: OK');
}
