import { createClient } from '@supabase/supabase-js';
import { describe, expect, it } from 'vitest';
import { createItemRepository } from './create-item-repository';
import type { Database } from './database.types';
import { createMemoryItemRepository } from './memory-item-repository';
import { createSupabaseItemRepository } from './supabase-item-repository';

const ROW = {
  id: '33333333-3333-4333-8333-333333333333',
  title: 'Item',
  created_at: '2026-01-01T09:00:00.123456+00:00',
};

/** A real client whose network layer returns a fixed response. */
function clientReturning(status: number, body: unknown) {
  const requests: Request[] = [];
  const client = createClient<Database>('https://example.supabase.co', 'sb_publishable_example', {
    auth: { persistSession: false },
    global: {
      fetch: (input, init) => {
        requests.push(new Request(input, init));
        return Promise.resolve(
          new Response(JSON.stringify(body), {
            status,
            headers: { 'content-type': 'application/json' },
          }),
        );
      },
    },
  });
  return { client, requests };
}

describe('memory repository', () => {
  it('returns new items first', async () => {
    const repository = createMemoryItemRepository();
    await repository.create({ title: 'a' });
    await repository.create({ title: '  b  ' });
    expect((await repository.list()).map((item) => item.title)).toEqual(['b', 'a']);
  });

  // The same lists are tested against the database in supabase/tests.
  it.each(['x'.repeat(120), '😀'.repeat(120)])('accepts the longest title', async (title) => {
    const repository = createMemoryItemRepository();
    expect((await repository.create({ title })).title).toBe(title);
  });

  it.each(['', '   ', '\n', '\t', '\u00a0', '\u3000\ufeff', 'x'.repeat(121), '😀'.repeat(121)])(
    'rejects an invalid title: %j',
    async (title) => {
      const repository = createMemoryItemRepository();
      await expect(repository.create({ title })).rejects.toThrow();
      expect(await repository.list()).toEqual([]);
    },
  );
});

describe('supabase repository', () => {
  it('maps rows to items', async () => {
    const { client, requests } = clientReturning(200, [ROW]);
    const items = await createSupabaseItemRepository(client).list();
    expect(items).toEqual([{ id: ROW.id, title: 'Item', createdAt: ROW.created_at }]);
    expect(requests[0]?.url).toContain('order=created_at.desc');
  });

  it('reports a server error instead of an empty list', async () => {
    const { client } = clientReturning(403, { code: '42501', message: 'permission denied' });
    await expect(createSupabaseItemRepository(client).list()).rejects.toThrow(
      'Could not load items',
    );
  });

  it('does not send an invalid title', async () => {
    const { client, requests } = clientReturning(201, ROW);
    await expect(createSupabaseItemRepository(client).create({ title: ' ' })).rejects.toThrow();
    expect(requests).toHaveLength(0);
  });
});

it('uses sample data only when no server is configured', async () => {
  const repository = createItemRepository({ appEnv: 'development', supabase: null });
  expect(await repository.list()).toHaveLength(2);
});
