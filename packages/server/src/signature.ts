import { createHash, createHmac, timingSafeEqual } from 'node:crypto';

/** Compares without giving away, by its speed, how much of the value was right. */
export function isSameSecret(given: string, expected: string): boolean {
  const digest = (value: string) => createHash('sha256').update(value).digest();
  return timingSafeEqual(digest(given), digest(expected));
}

const TOLERANCE_SECONDS = 5 * 60;

export interface SignedMessage {
  id: string | null;
  timestamp: string | null;
  signature: string | null;
  body: string;
}

/**
 * Checks an event by the Standard Webhooks rules (standardwebhooks.com): an HMAC of the id, the time and
 * the exact body. An old event is refused, so a copied one cannot be sent again later.
 */
export function isSignatureValid(
  { id, timestamp, signature, body }: SignedMessage,
  secret: string,
  now = Date.now(),
): boolean {
  if (id === null || signature === null) return false;
  // Stryker disable next-line ConditionalExpression: the next line also refuses it, because it has no digits
  if (timestamp === null) return false;
  if (!/^[\w.:-]{1,200}$/.test(id) || !/^\d{1,12}$/.test(timestamp)) return false;
  if (Math.abs(now / 1000 - Number(timestamp)) > TOLERANCE_SECONDS) return false;
  const key = Buffer.from(secret.replace(/^whsec_/, ''), 'base64');
  const expected = createHmac('sha256', key).update(`${id}.${timestamp}.${body}`).digest('base64');
  // More than one signature is sent while a secret is being replaced.
  return signature
    .split(' ')
    .slice(0, 5)
    .some((part) => isSameSecret(part, `v1,${expected}`));
}
