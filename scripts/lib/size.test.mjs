import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { test } from 'node:test';
import { findOverweight, measureApp } from './size.mjs';

test('the parts of a build are measured, and the one that grew is named', () => {
  const dist = mkdtempSync(join(tmpdir(), 'size-'));
  try {
    const files = { 'ios/a.hbc': 30, 'android/a.hbc': 20, 'web/a.js': 5000, 'web/more/b.js': 10 };
    for (const [name, length] of Object.entries(files)) {
      const path = join(dist, '_expo/static/js', name);
      mkdirSync(dirname(path), { recursive: true });
      writeFileSync(path, 'x'.repeat(length));
    }
    mkdirSync(join(dist, 'assets'));
    writeFileSync(join(dist, 'assets/picture'), 'x'.repeat(7));

    const sizes = measureApp(dist);
    assert.deepEqual([sizes.iosCode, sizes.androidCode, sizes.assets], [30, 20, 7]);
    assert.ok(sizes.browserCodeGzip > 0 && sizes.browserCodeGzip < 1000);
    const limits = { iosCode: 30, androidCode: 19, browserCodeGzip: 1000, assets: 7 };
    assert.deepEqual(findOverweight(sizes, limits), ['androidCode: 20 bytes, and the limit is 19']);
  } finally {
    rmSync(dist, { recursive: true });
  }
});

test('a part that was not found does not pass', () => {
  assert.deepEqual(findOverweight({ iosCode: 0 }, { iosCode: 5, assets: 5 }), [
    'iosCode: nothing was measured',
    'assets: nothing was measured',
  ]);
});
