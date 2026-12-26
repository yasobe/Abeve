import { createServer, type RequestListener, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterEach, describe, expect, it } from 'vitest';
import { post } from '../src/send';

let server: Server | undefined;
afterEach(() => {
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
    const { result } = await sendTo((_request, response) => response.writeHead(status).end());
    expect(result.state).toBe(state);
  });
});
