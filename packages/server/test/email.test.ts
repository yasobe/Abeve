import { actAs, ADMIN, ALICE, BOB, type TestDatabase } from '@repo/db/testing';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { createEmailHandler, createResendSender, type EmailSender } from '../src/email';
import { renderEmail } from '../src/email-templates';
import { enqueueJob, runJobs } from '../src/jobs';
import type { Rpc } from '../src/rpc';
import type { SendResult } from '../src/send';
import { clearJobs, createDatabase, jobsIn, skipWaiting } from './setup';

let db: TestDatabase;
let rpc: Rpc;

beforeAll(async () => {
  ({ db, rpc } = await createDatabase());
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
}, 60_000);
beforeEach(async () => {
  await clearJobs(db);
  await db.exec(`update public.user_settings set email_enabled = true, locale = 'he' where true`);
});
afterEach(() => vi.unstubAllGlobals());
afterAll(() => db.close());

const add = (template = 'welcome', params: Record<string, unknown> = {}, userId = ALICE.userId) =>
  enqueueJob(rpc, { kind: 'email.send', payload: { template, params }, key: template, userId });

function fakeSender(results: (SendResult | Error)[] = [], ignoresRepeats = false) {
  const sent: Parameters<EmailSender['send']>[0][] = [];
  const sender: EmailSender = {
    ignoresRepeats,
    send: (message) => {
      sent.push(message);
      const result = results.shift() ?? { state: 'sent' };
      return result instanceof Error ? Promise.reject(result) : Promise.resolve(result);
    },
  };
  return { sender, sent };
}
const run = (sender: EmailSender | null) =>
  runJobs({ rpc, handlers: { 'email.send': createEmailHandler(rpc, sender) }, runForMs: 5000 });

describe('a mail', () => {
  it('is written in the language of the person', async () => {
    await db.query(`update user_settings set locale = 'en' where user_id = $1`, [BOB.userId]);
    const { sender, sent } = fakeSender();
    await add();
    await enqueueJob(rpc, {
      kind: 'email.send',
      payload: { template: 'welcome' },
      key: 'bob',
      userId: BOB.userId,
    });
    expect(await run(sender)).toEqual({ done: 2, failed: 0 });
    expect(sent.map(({ to, subject }) => [to, subject])).toEqual([
      ['alice@test.example.com', 'ברוכים הבאים'],
      ['bob@test.example.com', 'Welcome'],
    ]);
  });

  it('is sent again after a failure, and not after a success', async () => {
    await add();
    const { sender, sent } = fakeSender([{ state: 'failed', reason: 'HTTP 503' }]);
    expect(await run(sender)).toEqual({ done: 0, failed: 1 });
    await skipWaiting(db);
    expect(await run(sender)).toEqual({ done: 1, failed: 0 });
    // As if the worker stopped right after sending.
    await db.exec(`update private.jobs set status = 'queued', payload = '{"template": "welcome"}'`);
    await run(sender);
    expect(sent).toHaveLength(2);
  });

  it.each([
    ['sent again with the same key, when the provider ignores repeats', true, 2, 'done'],
    ['not sent again, when the provider does not, and stays in the list', false, 1, 'dead'],
  ])('whose answer was lost is %s', async (_name, ignoresRepeats, times, status) => {
    await add();
    const { sender, sent } = fakeSender([new Error('no answer')], ignoresRepeats);
    await run(sender);
    await skipWaiting(db);
    await run(sender);
    expect(sent).toHaveLength(times);
    expect(new Set(sent.map(({ key }) => key)).size).toBe(1);
    expect((await jobsIn(db))[0]?.status).toBe(status);
  });

  it('is not repeated after a day, when the provider already forgot its key', async () => {
    await add();
    const { sender, sent } = fakeSender([new Error('no answer')], true);
    await run(sender);
    await db.exec(`update private.deliveries set created_at = now() - interval '24 hours'`);
    await skipWaiting(db);
    await run(sender);
    expect(sent).toHaveLength(1);
    expect((await jobsIn(db))[0]?.status).toBe('dead');
  });

  it.each([
    ['was sent, is not sent again', [], 1],
    ['got no answer, is not sent again', [new Error('no answer')], 1],
    ['was refused, is not sent again', [{ state: 'refused', reason: 'HTTP 422' } as const], 1],
    ['was not sent, is sent once', [{ state: 'failed', reason: 'HTTP 503' } as const], 2],
  ])('that %s, when an admin tries the job again', async (_name, results, times) => {
    await add();
    const { sender, sent } = fakeSender(results);
    await run(sender);
    // As if it used all its attempts, or the worker stopped right after sending.
    await db.exec(`update private.jobs set status = 'dead', payload = '{"template": "welcome"}'`);
    const { rows } = await db.query<{ id: string }>('select id from private.jobs');
    const retry = () =>
      actAs(db, ADMIN, (tx) =>
        tx.query('select public.admin_retry_job($1) as done', [rows[0]?.id]),
      );
    expect((await retry()).rows).toEqual([{ done: true }]);
    expect((await retry()).rows).toEqual([{ done: false }]);
    await run(sender);
    await run(sender);
    expect(sent).toHaveLength(times);
  });

  it('is not sent to someone who turned mail off, except a security notice', async () => {
    await db.exec('update public.user_settings set email_enabled = false where true');
    const { sender, sent } = fakeSender();
    await add('welcome');
    await add('admin_granted');
    expect(await run(sender)).toEqual({ done: 2, failed: 0 });
    expect(sent.map(({ subject }) => subject)).toEqual(['קיבלת הרשאת מנהל']);
  });

  it('is not sent to an address that was never confirmed', async () => {
    await db.query('update auth.users set email_confirmed_at = null where id = $1', [BOB.userId]);
    const { sender, sent } = fakeSender();
    await add('admin_granted', {}, BOB.userId);
    await run(sender);
    await db.exec('update auth.users set email_confirmed_at = now() where true');
    expect(sent).toEqual([]);
  });

  it('stops when it is refused, when the template is unknown, and without a provider or a person', async () => {
    await add('welcome');
    await run(fakeSender([{ state: 'refused', reason: 'HTTP 422' }]).sender);
    await add('no_such_template');
    await run(fakeSender().sender);
    await add('admin_granted');
    await run(null);
    await enqueueJob(rpc, { kind: 'email.send', payload: { template: 'welcome' }, key: 'nobody' });
    await run(fakeSender().sender);
    const jobs = await jobsIn(db);
    expect(jobs.map(({ status }) => status)).toEqual(['dead', 'dead', 'dead', 'dead']);
    expect(jobs[3]?.last_error).toBe('No user to send to');
  });

  it('goes to a new admin by itself, once', async () => {
    const { sender, sent } = fakeSender();
    await db.query('delete from user_roles where user_id = $1', [ADMIN.userId]);
    await db.query(`insert into user_roles (user_id, role) values ($1, 'admin')`, [ADMIN.userId]);
    await run(sender);
    await run(sender);
    const mail = ['admin@test.example.com', 'קיבלת הרשאת מנהל'];
    expect(sent.map(({ to, subject }) => [to, subject])).toEqual([mail]);
    // Giving the role again, after the second step was replaced.
    await db.query(
      `update user_roles set granted_at = now() + interval '1 second' where user_id = $1`,
      [ADMIN.userId],
    );
    await run(sender);
    expect(sent.map(({ to, subject }) => [to, subject])).toEqual([mail, mail]);
  });
});

describe('the templates', () => {
  it('set the direction of the text, and have the same content without design', () => {
    const he = renderEmail('welcome', 'he', { name: 'נועה' });
    const en = renderEmail('welcome', 'en', {});
    expect(he.html).toContain('lang="he" dir="rtl"');
    expect(he.text).toBe('שלום נועה,\n\nהחשבון שלך מוכן.');
    expect(en.html).toContain('lang="en" dir="ltr"');
    expect(en.text).toBe('Hello,\n\nYour account is ready.');
  });

  it('do not let a name add code to the mail', () => {
    const { html } = renderEmail('welcome', 'en', { name: `<img src=x onerror="alert('1')">` });
    expect(html).not.toContain('<img');
    expect(html).toContain('&lt;img src=x onerror=&quot;alert(&#39;1&#39;)&quot;&gt;');
  });
});

describe('the Resend provider', () => {
  const send = (status: number) => {
    const fetch = vi.fn(() => Promise.resolve(Response.json({ id: '1' }, { status })));
    vi.stubGlobal('fetch', fetch);
    const message = { to: 'a@example.com', key: 'job-1', subject: 's', html: 'h', text: 't' };
    const sender = createResendSender({ apiKey: 'key', from: 'app@example.com' });
    return { fetch, result: sender.send(message) };
  };

  it('is asked in its own format, with a key against repeats', async () => {
    const { fetch, result } = send(200);
    expect(await result).toEqual({ state: 'sent' });
    const [url, options] = fetch.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe('https://api.resend.com/emails');
    expect(options.headers).toMatchObject({
      authorization: 'Bearer key',
      'idempotency-key': 'job-1',
    });
    expect(JSON.parse(options.body as string)).toEqual({
      from: 'app@example.com',
      to: ['a@example.com'],
      subject: 's',
      html: 'h',
      text: 't',
    });
  });

  it.each([
    [429, 'failed'],
    [500, 'failed'],
    [422, 'refused'],
  ])('is understood when it answers %i', async (status, state) => {
    expect(await send(status).result).toEqual({ state, reason: `HTTP ${status}` });
  });
});
