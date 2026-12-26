import type { TestDatabase } from '@repo/db/testing';
import { createHmac } from 'node:crypto';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { createBackground, type Background } from '../src/background';
import type { JobHandler } from '../src/jobs';
import type { Rpc } from '../src/rpc';
import { isSignatureValid } from '../src/signature';
import { clearJobs, createDatabase, jobsIn, noConnections, skipWaiting, testConfig } from './setup';

const config = testConfig();
const onEvent = vi.fn<JobHandler>(() => Promise.resolve());

let db: TestDatabase;
let rpc: Rpc;
let background: Background;

beforeAll(async () => {
  ({ db, rpc } = await createDatabase());
  background = createBackground(config, { ...noConnections, rpc }, { example: onEvent });
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
}, 60_000);
beforeEach(async () => {
  await clearJobs(db);
  onEvent.mockClear();
});
afterAll(() => db.close());

const run = (authorization = `Bearer ${config.cronSecret}`) =>
  background.handleRun(
    new Request('http://localhost/api/jobs/run', { method: 'POST', headers: { authorization } }),
  );

interface EventOptions {
  id?: string;
  secondsAgo?: number;
  sentBody?: string;
  signature?: string;
}
const BODY = JSON.stringify({ type: 'item.created', data: { id: 7 } });
function event(body = BODY, { id = 'msg_1', secondsAgo = 0, ...changed }: EventOptions = {}) {
  const timestamp = Math.floor(Date.now() / 1000) - secondsAgo;
  const key = Buffer.from((config.webhookSecrets['example'] ?? '').slice(6), 'base64');
  const signature = createHmac('sha256', key).update(`${id}.${timestamp}.${body}`).digest('base64');
  return new Request('http://localhost/api/webhooks/example', {
    method: 'POST',
    headers: {
      'webhook-id': id,
      'webhook-timestamp': String(timestamp),
      'webhook-signature': changed.signature ?? `v1,${signature}`,
    },
    body: changed.sentBody ?? body,
  });
}
/** Signed as it is written, also when the id or the time makes no sense. */
const sign = (message: { id: unknown; timestamp: unknown; body: string }, secret: string) => {
  const key = Buffer.from(secret.replace('whsec_', ''), 'base64');
  const text = `${String(message.id)}.${String(message.timestamp)}.${message.body}`;
  return `v1,${createHmac('sha256', key).update(text).digest('base64')}`;
};
const receive = async (request: Request, source = 'example') => {
  const answer = await background.handleWebhook(request, source);
  return [answer.status, (await answer.json()) as unknown] as const;
};

describe('an event from outside', () => {
  it('is saved, and handled later', async () => {
    expect(await receive(event())).toEqual([200, { received: true, duplicate: false }]);
    expect(onEvent).not.toHaveBeenCalled();
    expect(await (await run()).json()).toEqual({ done: 1, failed: 0 });
    expect(onEvent).toHaveBeenCalledWith(
      expect.objectContaining({ payload: { type: 'item.created', data: { id: 7 } } }),
    );
  });

  it('is handled once when it arrives twice, also after it was handled', async () => {
    await receive(event());
    expect(await receive(event())).toEqual([200, { received: true, duplicate: true }]);
    await run();
    expect(await receive(event())).toEqual([200, { received: true, duplicate: true }]);
    await run();
    expect(onEvent).toHaveBeenCalledTimes(1);
  });

  it('is tried again when handling it fails', async () => {
    onEvent.mockRejectedValueOnce(new Error('busy'));
    await receive(event());
    expect(await (await run()).json()).toEqual({ done: 0, failed: 1 });
    await skipWaiting(db);
    expect(await (await run()).json()).toEqual({ done: 1, failed: 0 });
  });

  it.each([
    ['a body that was changed', () => event(BODY, { sentBody: BODY.replace('7', '8') })],
    ['a signature by someone else', () => event(BODY, { signature: 'v1,AAAA' })],
    ['an event that is six minutes old', () => event(BODY, { secondsAgo: 360 })],
    ['an event from the future', () => event(BODY, { secondsAgo: -360 })],
    [
      'an event without a signature',
      () => new Request('http://localhost', { method: 'POST', body: BODY }),
    ],
  ])('is refused: %s', async (_name, request) => {
    expect((await receive(request()))[0]).toBe(401);
    expect(await jobsIn(db)).toEqual([]);
  });

  it('is refused from an unknown source, when it is too big, and when it makes no sense', async () => {
    expect((await receive(event(), 'unknown'))[0]).toBe(404);
    expect((await receive(event(), 'constructor'))[0]).toBe(404);
    expect((await receive(event('x'.repeat(256 * 1024 + 1))))[0]).toBe(413);
    expect((await receive(event('not json')))[0]).toBe(400);
    expect((await receive(event('{"data": 1}')))[0]).toBe(400);
    // The database cannot store these, and the sender would try again forever.
    expect((await receive(event('{"type": "a", "b": "\\u0000"}')))[0]).toBe(400);
    expect((await receive(event('{"type": "a", "b": ["\\ud800"]}')))[0]).toBe(400);
    expect((await receive(event('{"type": "a", "\\u0000": 1}')))[0]).toBe(400);
    expect(await jobsIn(db)).toEqual([]);
  });

  it('says only what was wrong, and nothing keeps the answer', async () => {
    const refused = async (request: Request, source?: string) =>
      (await receive(request, source))[1];
    expect(await refused(event(), 'unknown')).toEqual({ error: 'not found' });
    expect(await refused(event('x'.repeat(256 * 1024 + 1)))).toEqual({ error: 'too large' });
    expect(await refused(event(BODY, { signature: 'v1,A' }))).toEqual({
      error: 'invalid signature',
    });
    expect(await refused(event('x'))).toEqual({ error: 'invalid event' });
    expect(await (await run('')).json()).toEqual({ error: 'unauthorized' });
    expect((await run('')).headers.get('cache-control')).toBe('no-store');
    const withoutSecret = new Request('http://localhost/api/jobs/run', { method: 'POST' });
    expect((await background.handleRun(withoutSecret)).status).toBe(401);
  });

  it('may be exactly as large as the limit, and may not be empty', async () => {
    const start = '{"type":"a","b":"';
    const largest = `${start}${'x'.repeat(256 * 1024 - start.length - 2)}"}`;
    expect((await receive(event(largest)))[0]).toBe(200);
    const { headers } = event('');
    const empty = new Request('http://localhost', { method: 'POST', headers });
    expect((await receive(empty))[0]).toBe(400);
  });

  it('is not confirmed when it could not be saved, so the sender tries again', async () => {
    const broken = createBackground(config, {
      ...noConnections,
      rpc: () => Promise.reject(new Error('offline')),
    });
    await expect(broken.handleWebhook(event(), 'example')).rejects.toThrow('offline');
  });
});

it('checks signatures like the official Standard Webhooks library', () => {
  const secret = `whsec_${Buffer.from('0123456789abcdef'.repeat(2)).toString('base64')}`;
  const message = {
    id: 'msg_1',
    timestamp: '1700000000',
    // Made with the package standardwebhooks 1.4.2.
    signature: 'v1,ZLFNnLhIsQe9iEz/n9GqcCFdpEp65rS+D8YJ4gwZXWM=',
    body: '{"type":"item.created"}',
  };
  expect(isSignatureValid(message, secret, 1_700_000_000_000)).toBe(true);
  expect(isSignatureValid({ ...message, id: 'msg_2' }, secret, 1_700_000_000_000)).toBe(false);
  // Five minutes, and not a second more.
  expect(isSignatureValid(message, secret, 1_700_000_300_000)).toBe(true);
  expect(isSignatureValid(message, secret, 1_700_000_301_000)).toBe(false);
  const replaced = { ...message, signature: `v1,AAAA ${message.signature}` };
  expect(isSignatureValid(replaced, secret, 1_700_000_000_000)).toBe(true);
});

describe('a signature that is right', () => {
  const secret = `whsec_${Buffer.from('0123456789abcdef'.repeat(2)).toString('base64')}`;
  const NOW = 1_700_000_000_000;
  const good = { id: 'msg_1', timestamp: '1700000000', body: '{}' };
  const check = (changed: Partial<Record<'id' | 'timestamp', string | null>>) => {
    const message = { ...good, ...changed };
    return isSignatureValid({ ...message, signature: sign(message, secret) }, secret, NOW);
  };

  it.each([
    [{ id: null }],
    [{ timestamp: null }],
    [{ id: 'a b' }],
    [{ id: ' a' }],
    [{ id: 'a ' }],
    [{ id: '' }],
    [{ id: 'a'.repeat(201) }],
    [{ timestamp: 'x1700000000' }],
    [{ timestamp: '1700000000x' }],
  ])('is still refused with %j', (changed) => {
    expect(check(changed)).toBe(false);
  });

  it('is accepted with every id that is allowed', () => {
    expect([check({}), check({ id: 'a.b:c-d_1' }), check({ id: 'a'.repeat(200) })]).toEqual([
      true,
      true,
      true,
    ]);
  });

  it('is looked for in the first five, and must be there', () => {
    const right = sign(good, secret);
    const after = (wrong: number) => [...Array<string>(wrong).fill('v1,AAAA'), right].join(' ');
    const valid = (signature: string | null) =>
      isSignatureValid({ ...good, signature }, secret, NOW);
    expect([valid(after(4)), valid(after(5)), valid(null)]).toEqual([true, false, false]);
  });

  it('is made with the whole secret, without the word before it', () => {
    const strange = `whsec_AAAAwhsec_${'B'.repeat(32)}`;
    const signature = sign(good, strange);
    expect(isSignatureValid({ ...good, signature }, strange, NOW)).toBe(true);
  });
});

describe('running the jobs', () => {
  it.each(['', 'Bearer ', 'Bearer wrong', config.cronSecret])(
    'is refused without the secret (%#)',
    async (authorization) => {
      await receive(event());
      expect((await run(authorization)).status).toBe(401);
      expect(onEvent).not.toHaveBeenCalled();
    },
  );

  it('does something with every source that is known, also before anything is written for it', async () => {
    const plain = createBackground(config, { ...noConnections, rpc });
    expect((await plain.handleWebhook(event(), 'example')).status).toBe(200);
    const request = new Request('http://localhost', {
      ...{ method: 'POST', headers: { authorization: `Bearer ${config.cronSecret}` } },
    });
    expect(await (await plain.handleRun(request)).json()).toEqual({ done: 1, failed: 0 });
  });

  it('removes the old ones once a day', async () => {
    await receive(event());
    await run();
    await db.exec(`update private.jobs set finished_at = now() - interval '31 days'`);
    await db.exec(`update private.job_schedules set next_run_at = now()`);
    await run();
    expect((await jobsIn(db)).map(({ kind }) => kind)).toEqual(['jobs.cleanup']);
  });

  it('includes the scheduled tasks', async () => {
    await db.exec(`update private.job_schedules set next_run_at = now()`);
    expect(await (await run()).json()).toEqual({ done: 1, failed: 0 });
    expect(await jobsIn(db)).toEqual([
      expect.objectContaining({ kind: 'jobs.cleanup', status: 'done' }),
    ]);
  });
});
