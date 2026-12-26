import { z } from 'zod';
import {
  emailTemplateSchema,
  isEssential,
  renderEmail,
  type RenderedEmail,
} from './email-templates';
import { requireDelivered } from './deliveries';
import { PermanentError, type JobHandler } from './jobs';
import type { Rpc } from './rpc';
import { post, type SendResult } from './send';

export interface EmailSender {
  /** True if the provider ignores a message with a key that it already got. */
  ignoresRepeats: boolean;
  send: (message: RenderedEmail & { to: string; key: string }) => Promise<SendResult>;
}

/** Resend remembers the key for a day, so trying again after a lost answer sends nothing twice. */
export function createResendSender({
  apiKey,
  from,
}: {
  apiKey: string;
  from: string;
}): EmailSender {
  return {
    ignoresRepeats: true,
    send: async ({ to, key, subject, html, text }) => {
      const { result } = await post(
        'https://api.resend.com/emails',
        { from, to: [to], subject, html, text },
        { authorization: `Bearer ${apiKey}`, 'idempotency-key': key },
      );
      return result;
    },
  };
}

/** LOCAL SUBSTITUTE for a mail provider: a mailbox on this computer. Nothing leaves it. */
export function createLocalEmailSender(mailUrl: string): EmailSender {
  return {
    ignoresRepeats: false,
    send: async ({ to, subject, html, text }) => {
      const { result } = await post(`${mailUrl}/api/v1/send`, {
        From: { Email: 'foundation@example.com' },
        To: [{ Email: to }],
        Subject: subject,
        HTML: html,
        Text: text,
      });
      return result;
    },
  };
}

const payloadSchema = z.object({
  template: emailTemplateSchema,
  params: z.record(z.string(), z.unknown()).default({}),
});
const targetSchema = z.array(
  z.object({ email: z.email(), locale: z.enum(['he', 'en']), email_enabled: z.boolean() }),
);

/** `email.send`: one template to one person, in their language. */
export function createEmailHandler(rpc: Rpc, sender: EmailSender | null): JobHandler {
  return async ({ id, payload, userId }) => {
    const { template, params } = payloadSchema.parse(payload);
    if (sender === null) throw new PermanentError('No mail provider is connected');
    if (userId === null) throw new PermanentError('No user to send to');
    const [target] = targetSchema.parse(await rpc('email_target', { for_user: userId }));
    if (!target || (!target.email_enabled && !isEssential(template))) return;

    const message = renderEmail(template, target.locale, params);
    const delivery = { for_job: id, to_target: 'email' };
    const repeat = { repeat_unknown: sender.ignoresRepeats };
    if (!z.boolean().parse(await rpc('begin_delivery', { ...delivery, ...repeat }))) {
      await requireDelivered(rpc, id);
      return;
    }

    const result = await sender.send({ ...message, to: target.email, key: id });
    await rpc('end_delivery', {
      ...delivery,
      new_state: result.state,
      ...(result.state !== 'sent' && { why: result.reason }),
    });
    await requireDelivered(rpc, id);
  };
}
