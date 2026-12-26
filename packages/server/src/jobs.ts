import { reportProblem } from '@repo/shared';
import { z } from 'zod';
import type { Rpc } from './rpc';

export interface Job {
  id: string;
  payload: unknown;
  userId: string | null;
  attempt: number;
}
export type JobHandler = (job: Job) => Promise<void>;

/** Trying again will not help. The job stops here, and its error stays in the table. */
export class PermanentError extends Error {}

const claimedSchema = z.array(
  z.object({
    id: z.uuid(),
    kind: z.string(),
    payload: z.unknown(),
    user_id: z.uuid().nullable(),
    attempt: z.number(),
    lease: z.uuid(),
  }),
);

export interface NewJob {
  kind: string;
  payload: Record<string, unknown>;
  /** Adding the same key again does nothing. Build it from what happened, not from the time. */
  key: string;
  userId?: string;
  startAt?: Date;
}

/** Returns false if a job with this key already exists. */
export async function enqueueJob(rpc: Rpc, job: NewJob): Promise<boolean> {
  const answer = await rpc('enqueue_job', {
    job_kind: job.kind,
    job_payload: job.payload,
    job_key: job.key,
    ...(job.userId !== undefined && { for_user: job.userId }),
    ...(job.startAt && { start_at: job.startAt.toISOString() }),
  });
  return z.boolean().parse(answer);
}

export interface RunSummary {
  done: number;
  failed: number;
}

/** Runs what is waiting, one job after the other, until nothing is left or the time is over. */
export async function runJobs({
  rpc,
  handlers,
  runForMs,
}: {
  rpc: Rpc;
  handlers: Record<string, JobHandler>;
  runForMs: number;
}): Promise<RunSummary> {
  const stopAt = Date.now() + runForMs;
  const summary: RunSummary = { done: 0, failed: 0 };
  while (Date.now() < stopAt) {
    // One at a time. A job that was taken and not started would wait for its lock to expire.
    const [job] = claimedSchema.parse(await rpc('claim_jobs', { batch: 1 }));
    if (!job) break;
    const { id, kind, payload, lease, attempt } = job;
    try {
      // Object.hasOwn: a kind such as "constructor" is not a handler.
      const handler = Object.hasOwn(handlers, kind) ? handlers[kind] : undefined;
      if (!handler) throw new PermanentError(`No handler for ${kind}`);
      await handler({ id, payload, userId: job.user_id, attempt });
      await rpc('finish_job', { job_id: id, job_lease: lease });
      summary.done++;
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      reportProblem(`Job ${kind} ${id} failed`, error);
      const mayRetry = !(error instanceof PermanentError || error instanceof z.ZodError);
      await rpc('fail_job', { job_id: id, job_lease: lease, error: message, may_retry: mayRetry });
      summary.failed++;
    }
  }
  return summary;
}
