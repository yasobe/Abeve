import { z } from 'zod';
import { requireDelivered } from './deliveries';
import { enqueueJob, PermanentError, type JobHandler } from './jobs';
import type { Rpc } from './rpc';
import { post, type SendResult } from './send';

export interface PushMessage {
  token: string;
  title: string;
  body: string;
}
/** `isGone`: the app was removed from that phone, so its address should be forgotten. */
export type PushResult = SendResult & { isGone?: boolean; receiptId?: string };

export type Receipt = { state: 'sent' | 'gone' } | { state: 'refused'; reason: string };

export interface PushSender {
  send: (message: PushMessage) => Promise<PushResult>;
  /** Later, the provider knows what happened. An id that is missing in the answer has no result yet. */
  readReceipts: (ids: string[]) => Promise<Record<string, Receipt>>;
}

const EXPO_URL = 'https://exp.host/--/api/v2/push';
const GONE = 'DeviceNotRegistered';
const expoErrorSchema = z.object({
  status: z.literal('error'),
  details: z.object({ error: z.string().optional() }).optional(),
});
const expoTicketSchema = z.object({
  data: z.union([z.object({ status: z.literal('ok'), id: z.string() }), expoErrorSchema]),
});
const expoReceiptsSchema = z.object({
  data: z.record(z.string(), z.union([z.object({ status: z.literal('ok') }), expoErrorSchema])),
});

export function createExpoPushSender(accessToken: string | null): PushSender {
  const headers: Record<string, string> =
    accessToken === null ? {} : { authorization: `Bearer ${accessToken}` };
  return {
    send: async ({ token, title, body }) => {
      const answer = await post(`${EXPO_URL}/send`, { to: token, title, body }, headers);
      if (answer.result.state !== 'sent') return answer.result;
      const { data } = expoTicketSchema.parse(answer.body);
      if (data.status === 'ok') return { state: 'sent', receiptId: data.id };
      const reason = data.details?.error ?? 'unknown';
      if (reason === 'MessageRateExceeded') return { state: 'failed', reason };
      return { state: 'refused', reason, isGone: reason === GONE };
    },
    readReceipts: async (ids) => {
      const { result, body } = await post(`${EXPO_URL}/getReceipts`, { ids }, headers);
      if (result.state !== 'sent') throw new Error(`Receipts: ${result.reason}`);
      return Object.fromEntries(
        Object.entries(expoReceiptsSchema.parse(body).data).map(
          ([id, receipt]): [string, Receipt] => {
            if (receipt.status === 'ok') return [id, { state: 'sent' }];
            const reason = receipt.details?.error ?? 'unknown';
            return [id, reason === GONE ? { state: 'gone' } : { state: 'refused', reason }];
          },
        ),
      );
    },
  };
}

/** LOCAL SUBSTITUTE for notifications: shows them in the mailbox on this computer. No phone gets them. */
export function createLocalPushSender(mailUrl: string): PushSender {
  return {
    send: async ({ token, title, body }) => {
      const { result } = await post(`${mailUrl}/api/v1/send`, {
        From: { Email: 'push@example.com' },
        To: [{ Email: `${token.replace(/[^A-Za-z0-9_-]/g, '')}@push.example.com` }],
        Subject: title,
        Text: body,
      });
      return result;
    },
    readReceipts: () => Promise.resolve({}),
  };
}

const payloadSchema = z.object({
  title: z.string().trim().min(1).max(100),
  body: z.string().trim().min(1).max(500),
});
const targetsSchema = z.array(z.object({ device_id: z.uuid(), push_token: z.string() }));

/** `push.send`: one notification to every phone where the person is signed in. */
export function createPushHandler(rpc: Rpc, sender: PushSender | null): JobHandler {
  return async ({ id, payload, userId, attempt }) => {
    const { title, body } = payloadSchema.parse(payload);
    if (sender === null) throw new PermanentError('No notification provider is connected');
    if (userId === null) throw new PermanentError('No user to send to');
    const targets = targetsSchema.parse(await rpc('push_targets', { for_user: userId }));

    const receipts: Record<string, string> = {};
    for (const { device_id: device, push_token: token } of targets) {
      const delivery = { for_job: id, to_target: device };
      // Without an answer we do not know if it arrived. A lost notification is better than two.
      const mayBegin = await rpc('begin_delivery', { ...delivery, repeat_unknown: false });
      if (!z.boolean().parse(mayBegin)) continue;
      let result: PushResult;
      try {
        result = await sender.send({ token, title, body });
      } catch (error) {
        // One phone must not stop the others. It stays "started", which means that we do not know.
        const why = error instanceof Error ? error.message : String(error);
        await rpc('end_delivery', { ...delivery, new_state: 'started', why });
        continue;
      }
      await rpc('end_delivery', {
        ...delivery,
        new_state: result.isGone === true ? 'gone' : result.state,
        ...(result.state !== 'sent' && { why: result.reason }),
      });
      if (result.isGone === true) await rpc('forget_push_token', { gone_token: token });
      if (result.receiptId !== undefined) receipts[result.receiptId] = token;
    }
    if (Object.keys(receipts).length > 0) {
      await enqueueJob(rpc, {
        kind: 'push.receipts',
        payload: { receipts },
        key: `push.receipts:${id}:${attempt}`,
        userId,
        startAt: new Date(Date.now() + 15 * 60_000),
      });
    }
    await requireDelivered(rpc, id);
  };
}

const receiptsSchema = z.object({ receipts: z.record(z.string(), z.string()) });

/**
 * `push.receipts`: what happened after the provider accepted the messages. Wrong credentials of Apple or
 * Google are found out only here, so a refusal must stay in the list. Nothing is sent again.
 */
export function createReceiptsHandler(rpc: Rpc, sender: PushSender | null): JobHandler {
  return async ({ payload }) => {
    const { receipts } = receiptsSchema.parse(payload);
    if (sender === null) throw new PermanentError('No notification provider is connected');
    const results = await sender.readReceipts(Object.keys(receipts));
    const reasons: string[] = [];
    let missing = 0;
    for (const [id, token] of Object.entries(receipts)) {
      const result = results[id];
      if (result === undefined) missing++;
      else if (result.state === 'gone') await rpc('forget_push_token', { gone_token: token });
      else if (result.state === 'refused') reasons.push(result.reason);
    }
    if (missing > 0) reasons.push(`no result yet for ${missing}`);
    if (reasons.length === 0) return;
    const message = `Not every phone got it: ${reasons.join(', ')}`;
    throw missing > 0 ? new Error(message) : new PermanentError(message);
  };
}
