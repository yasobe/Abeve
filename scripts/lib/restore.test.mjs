import assert from 'node:assert/strict';
import { test } from 'node:test';
import { compare, extractCustom } from './restore.mjs';

test('what is missing, changed or new after a restore is named', () => {
  const before = { data: 'items 5 abc\nprofiles 2 def\n', rights: 'items anon\n' };
  assert.deepEqual(compare(before, before), []);
  assert.deepEqual(compare(before, { data: 'items 4 xyz\nprofiles 2 def\n', rights: '' }), [
    'data, missing: items 5 abc',
    'data, new: items 4 xyz',
    'rights, missing: items anon',
  ]);
  assert.equal(compare({ data: '' }, { data: '' }).length, 1);
});

test('our own rules are taken from the backup, and those of the servers are not', () => {
  const dump = [
    'SET a = 1;',
    'CREATE POLICY "mine" ON "storage"."objects"\n  FOR SELECT;',
    'CREATE OR REPLACE TRIGGER "ours" AFTER INSERT ON "auth"."users" EXECUTE FUNCTION "private"."add"();',
    'CREATE OR REPLACE TRIGGER "theirs" BEFORE UPDATE ON "storage"."objects" EXECUTE FUNCTION "storage"."x"();',
    'CREATE TABLE "auth"."users" ();',
  ].join('\n\n');
  const custom = extractCustom(dump);
  assert.match(custom, /"mine"[\s\S]*FOR SELECT;[\s\S]*"ours"/);
  assert.doesNotMatch(custom, /theirs|CREATE TABLE|SET a/);
});
