import { createClient } from '@supabase/supabase-js';
import { describe, expect, it } from 'vitest';
import { createItemRepository } from './create-item-repository';
import type { Database } from './database.types';
import { ITEM_PAGE_MAX, MAX_ITEMS, newItemSchema, type Item } from './item';
import { TooManyItemsError } from './item-repository';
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

describe('saving again after a lost answer', () => {
  it('keeps one item in memory', async () => {
    const repository = createMemoryItemRepository();
    await repository.create({ id: ROW.id, title: 'a' });
    await repository.create({ id: ROW.id, title: 'a' });
    expect((await repository.list()).map(({ id, title }) => ({ id, title }))).toEqual([
      { id: ROW.id, title: 'a' },
    ]);
  });

  it('returns the row that the first attempt created', async () => {
    const methods: string[] = [];
    const client = createClient<Database>('https://example.supabase.co', 'sb_publishable_example', {
      auth: { persistSession: false },
      global: {
        fetch: (input, init) => {
          const { method, url } = new Request(input, init);
          methods.push(`${method} ${new URL(url).searchParams.get('id') ?? ''}`);
          const isInsert = method === 'POST';
          return Promise.resolve(
            new Response(JSON.stringify(isInsert ? { code: '23505' } : ROW), {
              status: isInsert ? 409 : 200,
              headers: { 'content-type': 'application/json' },
            }),
          );
        },
      },
    });
    const item = await createSupabaseItemRepository(client).create({ id: ROW.id, title: 'Item' });
    expect(item.id).toBe(ROW.id);
    expect(methods).toEqual(['POST ', `GET eq.${ROW.id}`]);
  });
});

describe('supabase repository', () => {
  it('maps rows to items', async () => {
    const { client, requests } = clientReturning(200, [ROW]);
    const items = await createSupabaseItemRepository(client).list();
    expect(items).toEqual([{ id: ROW.id, title: 'Item', createdAt: ROW.created_at }]);
    expect(requests[0]?.url).toContain('order=created_at.desc%2Cid.desc');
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

const many = (count: number): Item[] =>
  Array.from({ length: count }, (_, n) => ({
    id: `00000000-0000-4000-9000-${String(n).padStart(12, '0')}`,
    title: `Item ${n}`,
    createdAt: ROW.created_at,
  }));

describe('one part of the list', () => {
  const titles = (items: Item[]) => items.map(({ title }) => title);

  it('goes through everything once, and says when there is no more', async () => {
    const repository = createMemoryItemRepository(many(5));
    const first = await repository.listPage({ size: 2 });
    expect([titles(first.items), first.hasMore]).toEqual([['Item 0', 'Item 1'], true]);
    // Something new meanwhile does not move the next part.
    await repository.create({ title: 'new' });
    const second = await repository.listPage({ size: 3, after: first.items[1] });
    expect([titles(second.items), second.hasMore]).toEqual([['Item 2', 'Item 3', 'Item 4'], false]);
    expect((await repository.listPage()).items).toHaveLength(6);
  });

  it('searches in the title, without the difference between large and small letters', async () => {
    const repository = createMemoryItemRepository(many(12));
    const page = await repository.listPage({ search: ' ITEM 1 ', size: 2 });
    expect([titles(page.items), page.hasMore]).toEqual([['Item 1', 'Item 10'], true]);
    expect(await repository.listPage({ search: '%' })).toEqual({ items: [], hasMore: false });
  });

  it('asks the server from the last item that is shown', async () => {
    const { client, requests } = clientReturning(200, { items: [ROW], has_more: true });
    const after = { id: ROW.id, createdAt: ROW.created_at };
    const page = await createSupabaseItemRepository(client).listPage({ search: 'a', after });
    expect(page).toEqual({
      items: [{ id: ROW.id, title: 'Item', createdAt: ROW.created_at }],
      hasMore: true,
    });
    expect(requests[0]?.url).toContain('/rpc/list_items');
    // All the digits of the time, or the next part would skip items.
    expect(await requests[0]?.json()).toEqual({
      search: 'a',
      page_size: 20,
      before_created_at: ROW.created_at,
      before_id: ROW.id,
    });
  });

  it('reports an error, and does not send an invalid request', async () => {
    const { client, requests } = clientReturning(403, { code: '42501', message: 'no' });
    const repository = createSupabaseItemRepository(client);
    await expect(repository.listPage()).rejects.toThrow('Could not load items');
    await expect(repository.listPage({ size: ITEM_PAGE_MAX + 1 })).rejects.toThrow();
    await expect(repository.listPage({ after: { id: 'x', createdAt: 'x' } })).rejects.toThrow();
    expect(requests).toHaveLength(1);
  });
});

describe('a full list', () => {
  it('says so in memory, and still accepts saving again', async () => {
    const items = many(MAX_ITEMS);
    const repository = createMemoryItemRepository(items);
    await expect(repository.create({ title: 'one more' })).rejects.toThrow(TooManyItemsError);
    const [first] = items;
    expect(await repository.create({ id: first?.id, title: 'again' })).toEqual(first);
  });

  it('is told apart from other refusals of the server', async () => {
    const create = (message: string) =>
      createSupabaseItemRepository(clientReturning(403, { code: '42501', message }).client).create({
        title: 'Item',
      });
    await expect(create('too many items')).rejects.toThrow(TooManyItemsError);
    await expect(create('permission denied')).rejects.toThrow('Could not create the item');
  });
});

it('uses sample data only when no server is configured', async () => {
  const repository = createItemRepository(null);
  expect(await repository.list()).toHaveLength(2);
});

it('says why a title was refused', () => {
  const { error } = newItemSchema.safeParse({ title: 'x'.repeat(121) });
  expect(error?.issues.map(({ message }) => message)).toEqual(['Title is too long']);
});
