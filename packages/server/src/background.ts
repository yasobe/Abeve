import { z } from 'zod';
import {
  createEmailHandler,
  createLocalEmailSender,
  createResendSender,
  type EmailSender,
} from './email';
import type { ServerConfig } from './env';
import {
  createFileCheckHandler,
  createFileDeleteHandler,
  createFileStorage,
  type FileStorage,
} from './files';
import { enqueueJob, runJobs, type JobHandler } from './jobs';
import {
  createExpoPushSender,
  createLocalPushSender,
  createPushHandler,
  createReceiptsHandler,
  type PushSender,
} from './push';
import { createRpc, type Rpc } from './rpc';
import { isSameSecret, isSignatureValid } from './signature';

export interface Background {
  /** Runs what is waiting. Whoever calls needs the cron secret. */
  handleRun: (request: Request) => Promise<Response>;
  /** Accepts one signed event from outside. The work itself happens later, in a job. */
  handleWebhook: (request: Request, source: string) => Promise<Response>;
}

/** Everything that talks to another system, so that tests can replace it. */
export interface Connections {
  rpc: Rpc;
  email: EmailSender | null;
  push: PushSender | null;
  files: FileStorage;
}

export function connect({ supabase, email, push, localMailUrl }: ServerConfig): Connections {
  return {
    rpc: createRpc(supabase),
    email:
      email === null
        ? null
        : email.provider === 'resend'
          ? createResendSender(email)
          : createLocalEmailSender(localMailUrl),
    push:
      push === null
        ? null
        : push.provider === 'expo'
          ? createExpoPushSender(push.accessToken)
          : createLocalPushSender(localMailUrl),
    files: createFileStorage(supabase.url, supabase.secretKey),
  };
}

const MAX_EVENT_BYTES = 256 * 1024;
const eventSchema = z.looseObject({ type: z.string().min(1).max(200) });

const answer = (status: number, body: Record<string, unknown>) =>
  Response.json(body, { status, headers: { 'cache-control': 'no-store' } });

export function createBackground(
  config: ServerConfig,
  connections: Connections = connect(config),
  /** What to do with an event of each source. */
  // Stryker disable next-line ArrowFunction: this handler does nothing, whatever it returns
  onEvent: Record<string, JobHandler> = { example: () => Promise.resolve() },
): Background {
  const { rpc, email, push, files } = connections;
  const handlers: Record<string, JobHandler> = {
    'email.send': createEmailHandler(rpc, email),
    'push.send': createPushHandler(rpc, push),
    'push.receipts': createReceiptsHandler(rpc, push),
    'files.check': createFileCheckHandler(files),
    'files.delete': createFileDeleteHandler(files),
    'jobs.cleanup': async () => {
      await rpc('delete_old_jobs', {});
    },
    ...Object.fromEntries(
      Object.entries(onEvent).map(([source, handler]) => [`webhook.${source}`, handler]),
    ),
  };

  return {
    handleRun: async (request) => {
      // Stryker disable next-line StringLiteral: every text without the secret is refused in the same way
      const given = request.headers.get('authorization') ?? '';
      if (!isSameSecret(given, `Bearer ${config.cronSecret}`)) {
        return answer(401, { error: 'unauthorized' });
      }
      return answer(200, { ...(await runJobs({ rpc, handlers, runForMs: 45_000 })) });
    },

    handleWebhook: async (request, source) => {
      const secret = Object.hasOwn(config.webhookSecrets, source)
        ? config.webhookSecrets[source]
        : undefined;
      if (secret === undefined) return answer(404, { error: 'not found' });

      const body = await readText(request, MAX_EVENT_BYTES);
      if (body === null) return answer(413, { error: 'too large' });
      const id = request.headers.get('webhook-id');
      const message = {
        id,
        timestamp: request.headers.get('webhook-timestamp'),
        signature: request.headers.get('webhook-signature'),
        body,
      };
      // Stryker disable next-line ConditionalExpression: a message without an id is not valid either
      if (id === null || !isSignatureValid(message, secret)) {
        return answer(401, { error: 'invalid signature' });
      }

      let event: z.infer<typeof eventSchema>;
      try {
        event = eventSchema.parse(JSON.parse(body, refuseUnstorable));
      } catch {
        return answer(400, { error: 'invalid event' });
      }
      // Saved before we answer. If saving fails, the sender gets an error and tries again.
      const isNew = await enqueueJob(rpc, {
        kind: `webhook.${source}`,
        payload: event,
        key: `webhook:${source}:${id}`,
      });
      return answer(200, { received: true, duplicate: !isNew });
    },
  };
}

/** Postgres cannot keep these characters. Without this, the sender would get an error and try forever. */
function refuseUnstorable(key: string, value: unknown): unknown {
  for (const text of [key, value]) {
    if (typeof text !== 'string') continue;
    // Half of a character does not survive the way to bytes and back.
    if (text.includes('\0') || Buffer.from(text).toString() !== text) {
      throw new Error('The event has a character that cannot be saved');
    }
  }
  return value;
}

/** Stops reading at the limit, so a huge body never fills the memory. */
async function readText(request: Request, maxBytes: number): Promise<string | null> {
  if (request.body === null) return '';
  const chunks: Uint8Array[] = [];
  let size = 0;
  for await (const chunk of request.body as unknown as AsyncIterable<Uint8Array>) {
    size += chunk.byteLength;
    if (size > maxBytes) return null;
    chunks.push(chunk);
  }
  return Buffer.concat(chunks).toString('utf8');
}
