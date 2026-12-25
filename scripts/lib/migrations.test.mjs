import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, test } from 'node:test';
import { APPLIED_FILE, MIGRATIONS_DIR, checksum, findProblems } from './migrations.mjs';

const OLD = '20260101000000_first.sql';
let root;

const write = (name, text) => writeFileSync(join(root, MIGRATIONS_DIR, name), text);
const record = (applied) => writeFileSync(join(root, APPLIED_FILE), JSON.stringify(applied));

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'migrations-'));
  mkdirSync(join(root, MIGRATIONS_DIR), { recursive: true });
  write(OLD, 'select 1;\n');
  record({ [OLD]: checksum(root, OLD) });
});
afterEach(() => rmSync(root, { recursive: true }));

test('accepts an untouched migration and a newer one', () => {
  write('20260202000000_second.sql', 'select 2;\n');
  assert.deepEqual(findProblems(root), []);
});

test('Windows line endings are not a change', () => {
  write(OLD, 'select 1;\r\n');
  assert.deepEqual(findProblems(root), []);
});

test('rejects a changed migration that already ran', () => {
  write(OLD, 'select 2;\n');
  assert.match(findProblems(root).join(), /already ran, but was changed/);
});

test('rejects a deleted migration that already ran', () => {
  rmSync(join(root, MIGRATIONS_DIR, OLD));
  assert.match(findProblems(root).join(), /already ran, but was deleted/);
});

test('rejects changing the file together with its record', () => {
  const base = { [OLD]: checksum(root, OLD) };
  write(OLD, 'select 2;\n');
  record({ [OLD]: checksum(root, OLD) });
  assert.match(findProblems(root, base).join(), /record in applied.json was changed/);
});

test('rejects a new migration dated before one that ran', () => {
  write('20250101000000_late.sql', 'select 0;\n');
  assert.match(findProblems(root).join(), /older than a migration that already ran/);
});

test('rejects a bad file name', () => {
  write('add-table.sql', 'select 0;\n');
  assert.match(findProblems(root).join(), /name must look like/);
});
