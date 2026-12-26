import { ALICE, type TestDatabase } from '@repo/db/testing';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { enqueueJob, PermanentError, runJobs, type JobHandler } from '../src/jobs';
import type { Rpc } from '../src/rpc';
import { clearJobs, createDatabase, jobsIn, skipWaiting } from './setup';

let db: TestDatabase;
let rpc: Rpc;

beforeAll(async () => {
  ({ db, rpc } = await createDatabase());
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
}, 60_000);
beforeEach(() => clearJobs(db));
afterAll(() => db.close());

const add = (key = 'one') =>
  enqueueJob(rpc, { kind: 'test.work', payload: { secret: 'private' }, key, userId: ALICE.userId });
const run = (handler: JobHandler) =>
  runJobs({ rpc, handlers: { 'test.work': handler }, runForMs: 5000 });

describe('a job', () => {
  it('runs once, and leaves no personal data behind', async () => {
    await add();
    const handler = vi.fn(() => Promise.resolve());
    expect(await run(handler)).toEqual({ done: 1, failed: 0 });
    expect(await run(handler)).toEqual({ done: 0, failed: 0 });
    expect(handler).toHaveBeenCalledTimes(1);
    expect(handler).toHaveBeenCalledWith(
      expect.objectContaining({ payload: { secret: 'private' }, userId: ALICE.userId, attempt: 1 }),
    );
    expect(await jobsIn(db)).toEqual([
      expect.objectContaining({ status: 'done', attempts: 1, payload: {} }),
    ]);
  });

  it('is added once, even if the same thing is reported twice, also after it is done', async () => {
    expect([await add(), await add()]).toEqual([true, false]);
    const handler = vi.fn(() => Promise.resolve());
    await run(handler);
    expect(await add()).toBe(false);
    await run(handler);
    expect(handler).toHaveBeenCalledTimes(1);
  });

  it('is tried again later when it fails, and not before its time', async () => {
    await add();
    const handler = vi.fn(() => Promise.resolve()).mockRejectedValueOnce(new Error('busy'));
    expect(await run(handler)).toEqual({ done: 0, failed: 1 });
    expect(await jobsIn(db)).toEqual([
      expect.objectContaining({ status: 'queued', last_error: 'busy' }),
    ]);
    await run(handler);
    expect(handler).toHaveBeenCalledTimes(1);

    await skipWaiting(db);
    expect(await run(handler)).toEqual({ done: 1, failed: 0 });
    expect(await jobsIn(db)).toEqual([
      expect.objectContaining({ status: 'done', attempts: 2, last_error: null }),
    ]);
  });

  it('waits longer after every failure, and stops after five', async () => {
    await add();
    const handler = vi.fn(() => Promise.reject(new Error('broken')));
    const waits: number[] = [];
    for (let i = 0; i < 7; i++) {
      await skipWaiting(db);
      await run(handler);
      const { rows } = await db.query<{ minutes: number }>(
        `select round(extract(epoch from run_at - now()) / 60)::int as minutes
         from private.jobs where status = 'queued'`,
      );
      waits.push(...rows.map(({ minutes }) => minutes));
    }
    expect(handler).toHaveBeenCalledTimes(5);
    expect(waits).toEqual([1, 2, 4, 8]);
    expect(await jobsIn(db)).toEqual([
      expect.objectContaining({ status: 'dead', attempts: 5, last_error: 'broken' }),
    ]);
  });

  it('stops at once when trying again cannot help', async () => {
    await add();
    await run(() => Promise.reject(new PermanentError('never')));
    await enqueueJob(rpc, { kind: 'test.unknown', payload: {}, key: 'two' });
    await run(() => Promise.resolve());
    expect((await jobsIn(db)).map(({ status, last_error }) => [status, last_error])).toEqual([
      ['dead', 'never'],
      ['dead', 'No handler for test.unknown'],
    ]);
  });

  it('disappears with the account', async () => {
    await add();
    await db
      .transaction(async (tx) => {
        await tx.query('delete from auth.users where id = $1', [ALICE.userId]);
        const { rows } = await tx.query(`select 1 from private.jobs where kind = 'test.work'`);
        expect(rows).toEqual([]);
        throw new Error('undo');
      })
      .catch((error: unknown) => {
        expect(String(error)).toBe('Error: undo');
      });
  });
});

describe('two workers', () => {
  const claim = async () =>
    (await rpc('claim_jobs', { batch: 1 })) as { id: string; lease: string }[];

  it('never get the same job', async () => {
    await add();
    expect(await claim()).toHaveLength(1);
    expect(await claim()).toEqual([]);
  });

  it('take over a job when the first one stopped, and the first one can no longer finish it', async () => {
    await add();
    const [first] = await claim();
    await db.exec(`update private.jobs set locked_until = now() - interval '1 second'`);
    const [second] = await claim();
    expect(second?.id).toBe(first?.id);

    const finish = (job?: { id: string; lease: string }) =>
      rpc('finish_job', { job_id: job?.id, job_lease: job?.lease });
    expect(await finish(first)).toBe(false);
    expect(
      await rpc('fail_job', {
        job_id: first?.id,
        job_lease: first?.lease,
        error: 'late',
        may_retry: true,
      }),
    ).toBe(false);
    expect(await finish(second)).toBe(true);
  });

  it('give up on a job that stops every worker', async () => {
    await add();
    for (let i = 0; i < 7; i++) {
      await claim();
      await db.exec(`update private.jobs set locked_until = now() - interval '1 second'`);
    }
    expect(await jobsIn(db)).toEqual([
      expect.objectContaining({
        status: 'dead',
        attempts: 5,
        last_error: 'The worker stopped in the middle',
      }),
    ]);
  });
});

describe('a scheduled task', () => {
  const cleanup = vi.fn(() => Promise.resolve());
  const runCleanup = () => runJobs({ rpc, handlers: { 'jobs.cleanup': cleanup }, runForMs: 5000 });

  it('runs once when its time comes, even if many times were missed', async () => {
    await db.exec(`update private.job_schedules set next_run_at = now() - interval '9 days'`);
    await runCleanup();
    await runCleanup();
    expect(cleanup).toHaveBeenCalledTimes(1);

    await db.exec(`update private.job_schedules set next_run_at = now()`);
    await runCleanup();
    expect(cleanup).toHaveBeenCalledTimes(2);
  });

  it('is tried again when it fails', async () => {
    cleanup.mockReset().mockRejectedValueOnce(new Error('busy'));
    await db.exec(`update private.job_schedules set next_run_at = now()`);
    expect(await runCleanup()).toEqual({ done: 0, failed: 1 });
    await skipWaiting(db);
    expect(await runCleanup()).toEqual({ done: 1, failed: 0 });
  });

  it('removes old finished jobs only', async () => {
    for (const key of ['old', 'new', 'waiting', 'stopped', 'stopped_long_ago']) await add(key);
    await db.exec(`
      update private.jobs set status = 'done', finished_at = now() - interval '31 days'
        where idempotency_key = 'old';
      update private.jobs set status = 'done', finished_at = now() where idempotency_key = 'new';
      update private.jobs set status = 'dead', finished_at = now() - interval '31 days'
        where idempotency_key = 'stopped';
      update private.jobs set status = 'dead', finished_at = now() - interval '91 days'
        where idempotency_key = 'stopped_long_ago';
    `);
    await rpc('delete_old_jobs', {});
    const { rows } = await db.query('select idempotency_key as key from private.jobs order by 1');
    expect(rows).toEqual([{ key: 'new' }, { key: 'stopped' }, { key: 'waiting' }]);
  });
});
