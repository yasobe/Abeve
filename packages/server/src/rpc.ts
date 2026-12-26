/** Calls a database function that only the server may call. Every answer is checked by the caller. */
export type Rpc = (name: string, args: Record<string, unknown>) => Promise<unknown>;

export function createRpc({ url, secretKey }: { url: string; secretKey: string }): Rpc {
  return async (name, args) => {
    const answer = await fetch(`${url}/rest/v1/rpc/${name}`, {
      method: 'POST',
      headers: { apikey: secretKey, 'content-type': 'application/json' },
      body: JSON.stringify(args),
      signal: AbortSignal.timeout(15_000),
    });
    const text = await answer.text();
    if (!answer.ok) throw new Error(`${name} failed with ${answer.status}: ${text.slice(0, 200)}`);
    return text === '' ? null : (JSON.parse(text) as unknown);
  };
}
