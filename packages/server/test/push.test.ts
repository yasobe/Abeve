import { ALICE, BOB, type TestDatabase } from '@repo/db/testing';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { enqueueJob, runJobs } from '../src/jobs';
import {
  createExpoPushSender,
  createPushHandler,
  createReceiptsHandler,
  type PushMessage,
  type PushResult,
  type PushSender,
  type Receipt,
} from '../src/push';
import type { Rpc } from '../src/rpc';
import { addPhone, clearJobs, createDatabase, jobsIn, skipWaiting } from './setup';

const PHONE = 'ExponentPushToken[phone]';
const TABLET = 'ExponentPushToken[tablet]';

let db: TestDatabase;
let rpc: Rpc;

beforeAll(async () => {
  ({ db, rpc } = await createDatabase());
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
}, 60_000);
beforeEach(async () => {
  await clearJobs(db);
  await db.exec('delete from public.devices where true');
  await addPhone(db, PHONE);
  await addPhone(db, TABLET);
  await addPhone(db, 'ExponentPushToken[bob]', BOB);
});
afterEach(() => vi.unstubAllGlobals());
afterAll(() => db.close());

const add = () =>
  enqueueJob(rpc, {
    kind: 'push.send',
    payload: { title: 'שלום', body: 'יש Item חדש' },
    key: 'push',
    userId: ALICE.userId,
  });

/** A provider that answers by the address, and remembers what it was asked to send. */
function fakeSender(
  results: Record<string, (PushResult | Error)[]> = {},
  receipts: Record<string, Receipt> = {},
) {
  const sent: string[] = [];
  const sender: PushSender = {
    send: ({ token }: PushMessage) => {
      sent.push(token);
      const result = results[token]?.shift() ?? { state: 'sent' };
      return result instanceof Error ? Promise.reject(result) : Promise.resolve(result);
    },
    readReceipts: () => Promise.resolve(receipts),
  };
  return { sender, sent };
}
const run = (sender: PushSender | null) =>
  runJobs({
    rpc,
    handlers: {
      'push.send': createPushHandler(rpc, sender),
      'push.receipts': createReceiptsHandler(rpc, sender),
    },
    runForMs: 5000,
  });
const tokens = async () =>
  (
    await db.query<{ push_token: string }>(
      'select push_token from devices where push_token is not null order by 1',
    )
  ).rows.map(({ push_token: token }) => token);

describe('a notification', () => {
  it('reaches every phone of the person, and nobody else', async () => {
    await add();
    const { sender, sent } = fakeSender();
    expect(await run(sender)).toEqual({ done: 1, failed: 0 });
    expect(sent.sort()).toEqual([PHONE, TABLET]);
  });

  it('is sent again only to the phone that did not get it', async () => {
    await add();
    const { sender, sent } = fakeSender({ [TABLET]: [{ state: 'failed', reason: 'HTTP 503' }] });
    expect(await run(sender)).toEqual({ done: 0, failed: 1 });
    await skipWaiting(db);
    expect(await run(sender)).toEqual({ done: 1, failed: 0 });
    expect(sent.sort()).toEqual([PHONE, TABLET, TABLET]);
  });

  it('is not sent twice when the answer was lost', async () => {
    await add();
    const { sender, sent } = fakeSender({ [PHONE]: [new Error('no answer')] });
    await run(sender);
    await skipWaiting(db);
    await run(sender);
    expect(sent.sort()).toEqual([PHONE, TABLET]);
    expect(await jobsIn(db)).toEqual([
      expect.objectContaining({
        status: 'dead',
        last_error: expect.stringContaining('no answer') as unknown,
      }),
    ]);
  });

  it('stays in the list with the reason when the provider refuses it', async () => {
    await add();
    const { sender, sent } = fakeSender({
      [PHONE]: [{ state: 'refused', reason: 'InvalidCredentials' }],
      [TABLET]: [{ state: 'failed', reason: 'HTTP 503' }],
    });
    await run(sender);
    expect((await jobsIn(db))[0]?.status).toBe('queued');
    // The other phone gets it now. The first one still did not.
    await skipWaiting(db);
    await run(sender);
    await skipWaiting(db);
    await run(sender);
    expect(sent.sort()).toEqual([PHONE, TABLET, TABLET]);
    expect(await jobsIn(db)).toEqual([
      expect.objectContaining({
        status: 'dead',
        last_error: expect.stringContaining('InvalidCredentials') as unknown,
      }),
    ]);
    expect(await tokens()).toContain(PHONE);
  });

  it('is not sent twice when the worker stopped before finishing', async () => {
    await add();
    const { sender, sent } = fakeSender();
    await run(sender);
    await db.exec(
      `update private.jobs set status = 'queued', payload = '{"title": "a", "body": "b"}'`,
    );
    await run(sender);
    expect(sent.sort()).toEqual([PHONE, TABLET]);
  });

  it('forgets a phone that no longer has the app', async () => {
    await add();
    const { sender } = fakeSender({
      [PHONE]: [{ state: 'refused', reason: 'DeviceNotRegistered', isGone: true }],
      [TABLET]: [{ state: 'sent', receiptId: 'receipt-1' }],
    });
    expect(await run(sender)).toEqual({ done: 1, failed: 0 });
    expect(await tokens()).toEqual(['ExponentPushToken[bob]', TABLET]);

    // The provider finds out about the other one later.
    await skipWaiting(db);
    await run(fakeSender({}, { 'receipt-1': { state: 'gone' } }).sender);
    expect(await tokens()).toEqual(['ExponentPushToken[bob]']);
  });

  describe('that the provider accepted, and refused later', () => {
    const sendBoth = async () => {
      await add();
      await run(
        fakeSender({
          [PHONE]: [{ state: 'sent', receiptId: 'r1' }],
          [TABLET]: [{ state: 'sent', receiptId: 'r2' }],
        }).sender,
      );
      await skipWaiting(db);
    };
    const receiptsJob = async () => (await jobsIn(db)).find(({ kind }) => kind === 'push.receipts');

    it('stays in the list with the reason, and a phone without the app is still forgotten', async () => {
      await sendBoth();
      const { sender } = fakeSender(
        {},
        { r1: { state: 'refused', reason: 'InvalidCredentials' }, r2: { state: 'gone' } },
      );
      await run(sender);
      expect(await receiptsJob()).toMatchObject({
        status: 'dead',
        attempts: 1,
        last_error: expect.stringContaining('InvalidCredentials') as unknown,
      });
      expect(await tokens()).toEqual(['ExponentPushToken[bob]', PHONE]);
    });

    it('is asked about again while there is no answer, and then stays in the list', async () => {
      await sendBoth();
      const { sender } = fakeSender({}, { r1: { state: 'sent' } });
      await run(sender);
      expect((await receiptsJob())?.status).toBe('queued');
      await skipWaiting(db);
      await run(fakeSender({}, { r1: { state: 'sent' }, r2: { state: 'sent' } }).sender);
      expect(await receiptsJob()).toMatchObject({ status: 'done', attempts: 2 });
    });
  });

  it('that failed does not mark the notifications of someone else', async () => {
    await add();
    await run(fakeSender({ [PHONE]: [{ state: 'refused', reason: 'MessageTooBig' }] }).sender);
    await enqueueJob(rpc, {
      kind: 'push.send',
      payload: { title: 'a', body: 'b' },
      key: 'bob',
      userId: BOB.userId,
    });
    await run(fakeSender().sender);
    expect((await jobsIn(db)).map(({ status }) => status)).toEqual(['dead', 'done']);
  });

  it('fails clearly when it is not said who should get it', async () => {
    await enqueueJob(rpc, { kind: 'push.send', payload: { title: 'a', body: 'b' }, key: 'x' });
    await run(fakeSender().sender);
    expect((await jobsIn(db))[0]).toMatchObject({
      status: 'dead',
      last_error: 'No user to send to',
    });
  });

  it('fails clearly when no provider is connected, or the text is missing', async () => {
    await add();
    await run(null);
    await enqueueJob(rpc, { kind: 'push.send', payload: { title: '' }, key: 'bad' });
    await run(fakeSender().sender);
    const jobs = await jobsIn(db);
    expect(jobs.map(({ status }) => status)).toEqual(['dead', 'dead']);
    expect(jobs[0]?.last_error).toBe('No notification provider is connected');
  });
});

describe('the Expo provider', () => {
  const send = (status: number, body: unknown) => {
    const fetch = vi.fn(() => Promise.resolve(Response.json(body, { status })));
    vi.stubGlobal('fetch', fetch);
    const result = createExpoPushSender('access').send({ token: PHONE, title: 'a', body: 'b' });
    return { fetch, result };
  };
  const refusal = (error: string) => ({
    data: { status: 'error', message: '', details: { error } },
  });

  it('is asked in its own format', async () => {
    const { fetch, result } = send(200, { data: { status: 'ok', id: 'r1' } });
    expect(await result).toEqual({ state: 'sent', receiptId: 'r1' });
    const [url, options] = fetch.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe('https://exp.host/--/api/v2/push/send');
    expect(options.headers).toMatchObject({ authorization: 'Bearer access' });
    expect(JSON.parse(options.body as string)).toEqual({ to: PHONE, title: 'a', body: 'b' });
  });

  it.each([
    ['the app was removed', 200, refusal('DeviceNotRegistered'), 'refused'],
    ['the message is too big', 200, refusal('MessageTooBig'), 'refused'],
    ['too many to one phone', 200, refusal('MessageRateExceeded'), 'failed'],
    ['too many requests', 429, {}, 'failed'],
    ['a problem on their side', 503, {}, 'failed'],
    ['a mistake on our side', 400, {}, 'refused'],
  ])('is understood: %s', async (name, status, body, state) => {
    const result = await send(status, body).result;
    expect(result).toMatchObject({ state });
    // Any other refusal is not about the phone, and forgetting its address would lose it.
    expect(result.isGone === true).toBe(name === 'the app was removed');
  });

  it('is asked later what happened', async () => {
    vi.stubGlobal('fetch', () =>
      Promise.resolve(
        Response.json({
          data: {
            a: { status: 'ok' },
            b: { status: 'error', details: { error: 'DeviceNotRegistered' } },
            c: { status: 'error', details: { error: 'InvalidCredentials' } },
            d: { status: 'error' },
          },
        }),
      ),
    );
    expect(await createExpoPushSender(null).readReceipts(['a', 'b', 'c', 'd', 'e'])).toEqual({
      a: { state: 'sent' },
      b: { state: 'gone' },
      c: { state: 'refused', reason: 'InvalidCredentials' },
      d: { state: 'refused', reason: 'unknown' },
    });
  });
});
