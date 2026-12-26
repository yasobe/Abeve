/**
 * What happened to one message. `failed` did not arrive and may be tried again, `refused` never will.
 * When there is no answer at all, sending throws, because the message may have arrived.
 */
export type SendResult = { state: 'sent' } | { state: 'refused' | 'failed'; reason: string };

/** Errors from before the connection was made, so nothing was sent. */
const NOT_CONNECTED = ['ECONNREFUSED', 'ENOTFOUND', 'EAI_AGAIN', 'UND_ERR_CONNECT_TIMEOUT'];

export async function post(
  url: string,
  body: unknown,
  headers: Record<string, string> = {},
): Promise<{ result: SendResult; body: unknown }> {
  let answer: Response;
  try {
    answer = await fetch(url, {
      method: 'POST',
      headers: { 'content-type': 'application/json', ...headers },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(15_000),
    });
  } catch (error) {
    const { cause } = error as { cause?: { code?: unknown } };
    const code = NOT_CONNECTED.find((known) => known === cause?.code);
    if (code === undefined) throw error;
    return { result: { state: 'failed', reason: code }, body: null };
  }
  const text = await answer.text();
  if (!answer.ok) {
    // A gateway answered instead of the provider, which may have received the message.
    if (answer.status === 502 || answer.status === 504) throw new Error(`HTTP ${answer.status}`);
    // 429 is "too many" and another 5xx is a problem on their side. Everything else is a mistake on ours.
    const state = answer.status === 429 || answer.status >= 500 ? 'failed' : 'refused';
    return { result: { state, reason: `HTTP ${answer.status}` }, body: null };
  }
  return { result: { state: 'sent' }, body: text === '' ? null : (JSON.parse(text) as unknown) };
}
