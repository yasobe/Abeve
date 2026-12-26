import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { connect } from '../src/background';
import { requireDelivered } from '../src/deliveries';
import { createEmailHandler } from '../src/email';
import { createFileStorage } from '../src/files';
import { PermanentError } from '../src/jobs';
import {
  createExpoPushSender,
  createPushHandler,
  createReceiptsHandler,
  type PushSender,
} from '../src/push';
import type { Rpc } from '../src/rpc';
import type { SendResult } from '../src/send';
import { testConfig } from './setup';

// What is sent to other systems, and what is written down after they answered. Nothing leaves here.

interface Sent {
  method: string;
  url: string;
  authorization: string | null;
  body: unknown;
}
let sent: Sent[];
let answers: Response[];
const ok = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  });

beforeEach(() => {
  sent = [];
  answers = [];
  vi.stubGlobal('fetch', async (input: string | URL | Request, init?: RequestInit) => {
    const request = new Request(input, init);
    const text = await request.text();
    sent.push({
      ...{ method: request.method, url: request.url },
      authorization: request.headers.get('authorization'),
      body: text === '' ? null : (JSON.parse(text) as unknown),
    });
    return answers.shift() ?? ok({});
  });
});
afterEach(() => {
  vi.unstubAllGlobals();
});

const USER = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const JOB = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const job = (payload: unknown, userId: string | null = USER) => ({
  ...{ id: JOB, payload, userId, attempt: 1 },
});

/** A database with these answers. `calls` is what it was asked. */
function database(results: Record<string, unknown>) {
  const calls: [string, unknown][] = [];
  const rpc: Rpc = (name, args) => {
    calls.push([name, args]);
    return Promise.resolve(name in results ? results[name] : null);
  };
  return {
    rpc,
    calls,
    argsOf: (name: string) => calls.filter(([n]) => n === name).map(([, a]) => a),
  };
}

describe('the provider that was chosen', () => {
  const mail = { to: 'a@example.com', key: 'k', subject: 'S', html: '<p>H</p>', text: 'T' };
  const push = { token: 'ExponentPushToken[a-1]', title: 'T', body: 'B' };

  it('is nobody, when nothing was chosen', () => {
    expect(connect(testConfig())).toMatchObject({ email: null, push: null });
  });

  it('is the mailbox on this computer', async () => {
    const { email, push: phones } = connect({
      ...testConfig(),
      ...{ email: { provider: 'local' }, push: { provider: 'local' } },
      localMailUrl: 'http://127.0.0.1:5',
    });
    expect(email?.ignoresRepeats).toBe(false);
    expect(await email?.send(mail)).toEqual({ state: 'sent' });
    expect(await phones?.send(push)).toEqual({ state: 'sent' });
    expect(await phones?.readReceipts(['a'])).toEqual({});
    expect(sent.map(({ url, body }) => [url, body])).toEqual([
      [
        'http://127.0.0.1:5/api/v1/send',
        {
          From: { Email: 'foundation@example.com' },
          To: [{ Email: 'a@example.com' }],
          ...{ Subject: 'S', HTML: '<p>H</p>', Text: 'T' },
        },
      ],
      [
        'http://127.0.0.1:5/api/v1/send',
        {
          From: { Email: 'push@example.com' },
          To: [{ Email: 'ExponentPushTokena-1@push.example.com' }],
          ...{ Subject: 'T', Text: 'B' },
        },
      ],
    ]);
  });

  it('is the real one', async () => {
    const { email, push: phones } = connect({
      ...testConfig(),
      email: { provider: 'resend', apiKey: 'key', from: 'me@example.com' },
      push: { provider: 'expo', accessToken: null },
    });
    expect(email?.ignoresRepeats).toBe(true);
    await email?.send(mail);
    answers = [ok({ data: { status: 'ok', id: 'r1' } })];
    expect(await phones?.send(push)).toEqual({ state: 'sent', receiptId: 'r1' });
    expect(sent.map(({ url, authorization }) => [url, authorization])).toEqual([
      ['https://api.resend.com/emails', 'Bearer key'],
      ['https://exp.host/--/api/v2/push/send', null],
    ]);
  });
});

describe('notifications', () => {
  it('without a reason are refused as unknown', async () => {
    answers = [ok({ data: { status: 'error' } })];
    const message = { token: 't', title: 'T', body: 'B' };
    expect(await createExpoPushSender('token').send(message)).toEqual({
      ...{ state: 'refused', reason: 'unknown', isGone: false },
    });
    expect(sent[0]?.authorization).toBe('Bearer token');
  });

  it('are asked about by their ids, and fail when nobody answers', async () => {
    const { readReceipts } = createExpoPushSender(null);
    const data = { a: { status: 'ok' }, b: { status: 'error' } };
    answers = [ok({ data }), ok({ data: {} }, 500)];
    expect(await readReceipts(['a', 'b'])).toEqual({
      ...{ a: { state: 'sent' }, b: { state: 'refused', reason: 'unknown' } },
    });
    expect(sent[0]).toMatchObject({
      url: 'https://exp.host/--/api/v2/push/getReceipts',
      body: { ids: ['a', 'b'] },
    });
    await expect(readReceipts(['a'])).rejects.toThrow('HTTP 500');
  });

  const phones = [1, 2].map((n) => ({
    device_id: `cccccccc-cccc-4ccc-8ccc-cccccccccc0${n}`,
    push_token: `t${n}`,
  }));
  const sender = (results: (SendResult | Error)[]): PushSender => ({
    send: () => {
      const result = results.shift() ?? { state: 'sent' };
      return result instanceof Error ? Promise.reject(result) : Promise.resolve(result);
    },
    readReceipts: () => Promise.resolve({ a: { state: 'refused', reason: 'BadKey' } }),
  });

  it('that got no answer stay unknown, and the next phone still gets one', async () => {
    const { rpc, argsOf } = database({
      ...{ push_targets: phones, begin_delivery: true, open_deliveries: [] },
    });
    const send = createPushHandler(rpc, sender([new Error('no answer')]));
    await send(job({ title: ' T ', body: 'B' }));
    const [first, second] = phones.map(({ device_id }) => ({ for_job: JOB, to_target: device_id }));
    expect(argsOf('begin_delivery')).toEqual([
      { ...first, repeat_unknown: false },
      { ...second, repeat_unknown: false },
    ]);
    // Strict: there is no reason next to something that was sent.
    expect(argsOf('end_delivery')).toStrictEqual([
      { ...first, new_state: 'started', why: 'no answer' },
      { ...second, new_state: 'sent' },
    ]);
  });

  it('that were refused are written with the reason', async () => {
    const { rpc, argsOf } = database({
      ...{ push_targets: phones.slice(1), begin_delivery: true, open_deliveries: [] },
    });
    const refused: SendResult = { state: 'refused', reason: 'TooBig' };
    await createPushHandler(rpc, sender([refused]))(job({ title: 'T', body: 'B' }));
    expect(argsOf('end_delivery')).toEqual([
      expect.objectContaining({ new_state: 'refused', why: 'TooBig' }),
    ]);
  });

  it.each([
    { title: ' ', body: 'B' },
    { title: 'T', body: ' ' },
    { title: 'T'.repeat(101), body: 'B' },
    { title: 'T', body: 'B'.repeat(501) },
  ])('without a text, or with a long one, are not sent (%#)', async (payload) => {
    const { rpc, calls } = database({});
    await expect(createPushHandler(rpc, sender([]))(job(payload))).rejects.toThrow();
    expect(calls).toEqual([]);
  });

  it('say everything that went wrong after they were accepted', async () => {
    const receipts = { receipts: { a: 't1', b: 't2' } };
    const { rpc } = database({});
    await expect(createReceiptsHandler(rpc, sender([]))(job(receipts))).rejects.toThrow(
      'Not every phone got it: BadKey, no result yet for 1',
    );
    const nobody = createReceiptsHandler(rpc, null)(job(receipts));
    await expect(nobody).rejects.toThrow(
      new PermanentError('No notification provider is connected'),
    );
  });
});

describe('a mail', () => {
  const target = [{ email: 'a@example.com', locale: 'he', email_enabled: true }];
  const send = async (result: SendResult) => {
    const { rpc, argsOf } = database({
      ...{ email_target: target, begin_delivery: true, open_deliveries: [] },
    });
    const sender = { ignoresRepeats: true, send: () => Promise.resolve(result) };
    await createEmailHandler(rpc, sender)(job({ template: 'welcome' }));
    return [argsOf('begin_delivery'), argsOf('end_delivery')];
  };
  const delivery = { for_job: JOB, to_target: 'email' };

  it('is written down with what happened, and with the reason when it was not sent', async () => {
    expect(await send({ state: 'sent' })).toStrictEqual([
      [{ ...delivery, repeat_unknown: true }],
      [{ ...delivery, new_state: 'sent' }],
    ]);
    expect((await send({ state: 'failed', reason: 'HTTP 503' }))[1]).toEqual([
      { ...delivery, new_state: 'failed', why: 'HTTP 503' },
    ]);
  });

  it('stops when there is nobody to send it', async () => {
    const stopped = createEmailHandler(database({}).rpc, null)(job({ template: 'welcome' }));
    await expect(stopped).rejects.toThrow(new PermanentError('No mail provider is connected'));
  });
});

describe('what was not delivered', () => {
  const check = (open: { state: string; reason: string | null }[]) =>
    requireDelivered(database({ open_deliveries: open }).rpc, JOB);

  it('is explained, one after the other', async () => {
    await expect(
      check([
        { state: 'started', reason: null },
        { state: 'started', reason: 'timeout' },
        { state: 'refused', reason: 'BadAddress' },
        { state: 'refused', reason: null },
      ]),
    ).rejects.toThrow(
      new PermanentError(
        'Not everything was sent: no answer, no answer (timeout), BadAddress, refused',
      ),
    );
  });
});

describe('the storage of files', () => {
  const storage = () => createFileStorage('http://127.0.0.1:1', 'sb_secret_x');
  const broken = () => ok({ message: 'broken', error: 'broken', code: 'InternalError' }, 500);

  it('reads, lists and removes in the bucket of the people', async () => {
    const { read, list, remove } = storage();
    const picture = { headers: { 'content-type': 'image/png' } };
    answers = [ok({}), new Response('abc', picture), ok([{ name: '1.png' }]), ok([])];
    expect(await read('me/1.png')).toEqual({
      ...{ bytes: new TextEncoder().encode('abc'), type: 'image/png' },
    });
    expect(await list('me')).toEqual(['1.png']);
    await remove(['me/1.png']);
    const at = (path: string) => `http://127.0.0.1:1/storage/v1/object/${path}`;
    expect(sent.map(({ method, url }) => [method, url])).toEqual([
      ['GET', at('info/user-files/me/1.png')],
      ['GET', at('user-files/me/1.png')],
      ['POST', at('list/user-files')],
      ['DELETE', at('user-files')],
    ]);
    expect(sent[2]?.body).toMatchObject({ prefix: 'me', limit: 100 });
    expect(sent[3]?.body).toEqual({ prefixes: ['me/1.png'] });
  });

  it('knows that a file is not there', async () => {
    answers = [ok({ message: 'not found', error: 'not_found', code: 'NoSuchKey' }, 404)];
    expect(await storage().read('me/1.png')).toBeNull();
    expect(sent).toHaveLength(1);
  });

  it('fails when the server refuses', async () => {
    answers = [ok({}), broken(), broken(), broken()];
    await expect(storage().read('me/1.png')).rejects.toThrow('Could not read a file');
    await expect(storage().list('me')).rejects.toThrow('Could not list files');
    await expect(storage().remove(['me/1.png'])).rejects.toThrow('Could not remove files');
  });
});
