import { z } from 'zod';
import { PermanentError } from './jobs';
import type { Rpc } from './rpc';

const openSchema = z.array(z.object({ state: z.string(), reason: z.string().nullable() }));

/**
 * The last step of a job that sends. A message that was refused, or that got no answer, is not sent
 * again, so without this the next attempt would find nothing to do and the job would look successful.
 */
export async function requireDelivered(rpc: Rpc, jobId: string): Promise<void> {
  const open = openSchema.parse(await rpc('open_deliveries', { for_job: jobId }));
  if (open.length === 0) return;
  const reasons = open.map(({ state, reason }) =>
    state === 'started' ? `no answer${reason === null ? '' : ` (${reason})`}` : (reason ?? state),
  );
  const message = `Not everything was sent: ${reasons.join(', ')}`;
  throw open.some(({ state }) => state === 'failed')
    ? new Error(message)
    : new PermanentError(message);
}
