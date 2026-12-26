import { createServer, type RequestListener, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { post } from '../src/send';

let server: Server | undefined;
afterEach(() => {
  vi.unstubAllGlobals();
  server?.closeAllConnections();
  server?.close();
});

async function start(listener: RequestListener) {
  server = createServer(listener);
  await new Promise<void>((resolve) => server?.listen(0, '127.0.0.1', resolve));
  return `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
}
const sendTo = async (listener: RequestListener) => post(await start(listener), { a: 1 });

describe('sending', () => {
  it('knows that nothing was sent when there was no connection', async () => {
    const address = await start(() => undefined);
    await new Promise((resolve) => server?.close(resolve));
    expect((await post(address, {})).result).toEqual({
      state: 'failed',
      reason: 'ECONNREFUSED',
    });
  });

  it.each([
    ['the connection breaks', (_request, response) => response.destroy()],
    [
      'the answer stops in the middle',
      (_request, response) => {
        response.writeHead(200, { 'content-length': '100' });
        response.write('{"half":');
        setTimeout(() => response.destroy(), 20);
      },
    ],
    ['a gateway gives up waiting', (_request, response) => response.writeHead(504).end()],
    ['a gateway gets a broken answer', (_request, response) => response.writeHead(502).end()],
  ] satisfies [string, RequestListener][])(
    'does not claim to know what happened when %s',
    async (_name, listener) => {
      await expect(sendTo(listener)).rejects.toThrow();
    },
  );

  it.each([
    [200, 'sent'],
    [401, 'refused'],
    [429, 'failed'],
    [503, 'failed'],
  ])('understands the answer %i', async (status, state) => {
    const answer = await sendTo((_request, response) => response.writeHead(status).end());
    const reason = state === 'sent' ? {} : { reason: `HTTP ${status}` };
    expect(answer).toEqual({ result: { state, ...reason }, body: null });
  });

  it('sends JSON with the headers it got, and returns the answer', async () => {
    let received: unknown;
    const address = await start((request, response) => {
      const chunks: Buffer[] = [];
      request.on('data', (chunk: Buffer) => chunks.push(chunk));
      request.on('end', () => {
        const { 'content-type': type, 'x-key': key } = request.headers;
        received = [request.method, type, key, Buffer.concat(chunks).toString()];
        response.end('{"id":1}');
      });
    });
    expect((await post(address, { a: 1 }, { 'x-key': 'k' })).body).toEqual({ id: 1 });
    expect(received).toEqual(['POST', 'application/json', 'k', '{"a":1}']);
  });

  it.each(['ENOTFOUND', 'EAI_AGAIN', 'UND_ERR_CONNECT_TIMEOUT'])(
    'knows that %s means that nothing was sent',
    async (code) => {
      vi.stubGlobal('fetch', () => Promise.reject(new TypeError('failed', { cause: { code } })));
      expect(await post('http://x', {})).toEqual({
        ...{ result: { state: 'failed', reason: code }, body: null },
      });
    },
  );

  it.each([undefined, {}, { code: 'ECONNRESET' }, { code: 1 }])(
    'does not guess when the reason is %j',
    async (cause) => {
      const error = new TypeError('failed', { cause });
      vi.stubGlobal('fetch', () => Promise.reject(error));
      await expect(post('http://x', {})).rejects.toBe(error);
    },
  );
});
