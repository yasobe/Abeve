import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import { test } from 'node:test';
import { findSlow, measure, percentile, signToken } from './load.mjs';

test('the slow end of the times is found', () => {
  const times = Array.from({ length: 100 }, (_, i) => 100 - i);
  assert.equal(percentile(times, 50), 50);
  assert.equal(percentile(times, 95), 95);
  assert.ok(Number.isNaN(percentile([], 95)));
});

test('a token is signed with the secret of the run', () => {
  const [head, body, signature] = signToken({ sub: 'a' }, 'secret').split('.');
  assert.deepEqual(JSON.parse(Buffer.from(body, 'base64url').toString()), { sub: 'a' });
  const expected = createHmac('sha256', 'secret').update(`${head}.${body}`).digest('base64url');
  assert.equal(signature, expected);
});

test('requests are counted, and also those that failed', async () => {
  const ask = async (person) => {
    await new Promise((resolve) => setTimeout(resolve, 2));
    if (person === 1) throw new Error('no answer');
    return null;
  };
  const result = await measure({ people: 2, seconds: 0.1, ask });
  assert.ok(result.requests > 2);
  assert.ok(result.failures.length > 0 && result.failures.length < result.requests);
});

test('slow, failed, missing and too few answers do not pass', () => {
  const good = { slow: 100, requests: 50, failures: [] };
  assert.deepEqual(findSlow('list', good, 100), []);
  assert.equal(findSlow('list', { ...good, slow: 101 }, 100).length, 1);
  assert.equal(findSlow('list', { ...good, slow: NaN }, 100).length, 1);
  assert.equal(findSlow('list', { ...good, failures: ['500'] }, 100).length, 1);
  assert.equal(findSlow('list', { ...good, requests: 3 }, 100).length, 1);
});
