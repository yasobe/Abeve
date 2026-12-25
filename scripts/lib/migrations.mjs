// A migration that already ran somewhere must never change: other databases would not get the
// change, and environments would drift apart. applied.json records what ran, with a checksum.
import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

export const MIGRATIONS_DIR = 'supabase/migrations';
export const APPLIED_FILE = `${MIGRATIONS_DIR}/applied.json`;

export function readApplied(root) {
  return JSON.parse(readFileSync(join(root, APPLIED_FILE), 'utf8'));
}

export function checksum(root, name) {
  // Normalised, so Windows line endings do not count as a change.
  const text = readFileSync(join(root, MIGRATIONS_DIR, name), 'utf8').replaceAll('\r\n', '\n');
  return createHash('sha256').update(text).digest('hex');
}

export function listMigrations(root) {
  return readdirSync(join(root, MIGRATIONS_DIR))
    .filter((name) => name.endsWith('.sql'))
    .sort();
}

/** `base` is applied.json as it is on the target branch, when known. */
export function findProblems(root, base = {}) {
  const applied = readApplied(root);
  const names = listMigrations(root);
  const problems = [];

  for (const name of names) {
    if (!/^\d{14}_[a-z0-9_]+\.sql$/.test(name)) {
      problems.push(`${name}: name must look like 20260131120000_add_something.sql`);
    }
  }
  for (const [name, expected] of Object.entries(applied)) {
    if (!existsSync(join(root, MIGRATIONS_DIR, name)))
      problems.push(`${name}: already ran, but was deleted`);
    else if (checksum(root, name) !== expected)
      problems.push(`${name}: already ran, but was changed`);
  }
  for (const [name, expected] of Object.entries(base)) {
    if (applied[name] !== expected)
      problems.push(`${name}: its record in applied.json was changed or removed`);
  }
  const newest = Object.keys(applied).sort().at(-1) ?? '';
  for (const name of names) {
    if (!(name in applied) && name < newest) {
      problems.push(`${name}: is older than a migration that already ran. Give it a newer date`);
    }
  }
  return problems;
}
