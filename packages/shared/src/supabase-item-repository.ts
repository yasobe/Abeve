import type { SupabaseClient } from '@supabase/supabase-js';
import { z } from 'zod';
import type { Database } from './database.types';
import { itemPageRequestSchema, itemSchema, itemToSaveSchema } from './item';
import { TooManyItemsError, type PagedItemRepository } from './item-repository';

const UNIQUE_VIOLATION = '23505';
const COLUMNS = 'id, title, created_at';

const rowSchema = z
  .object({ id: z.string(), title: z.string(), created_at: z.string() })
  .transform((row) => ({ id: row.id, title: row.title, createdAt: row.created_at }))
  .pipe(itemSchema);
const pageSchema = z
  .object({ items: z.array(rowSchema), has_more: z.boolean() })
  .transform((page) => ({ items: page.items, hasMore: page.has_more }));

/** Row Level Security limits every query to rows owned by the signed-in user. */
export function createSupabaseItemRepository(
  client: SupabaseClient<Database>,
): PagedItemRepository {
  return {
    list: async () => {
      const { data, error } = await client
        .from('items')
        .select(COLUMNS)
        .order('created_at', { ascending: false })
        .order('id', { ascending: false });
      if (error) throw new Error('Could not load items', { cause: error });
      return z.array(rowSchema).parse(data);
    },
    listPage: async (request = {}) => {
      const { search, after, size } = itemPageRequestSchema.parse(request);
      const { data, error } = await client.rpc('list_items', {
        search,
        page_size: size,
        ...(after && { before_created_at: after.createdAt, before_id: after.id }),
      });
      if (error) throw new Error('Could not load items', { cause: error });
      return pageSchema.parse(data);
    },
    create: async (input) => {
      const { id, title } = itemToSaveSchema.parse(input);
      let { data, error } = await client
        .from('items')
        .insert({ title, ...(id !== undefined && { id }) })
        .select(COLUMNS)
        .single();
      // An earlier attempt arrived and its answer was lost. The access rules allow only our own row.
      if (error?.code === UNIQUE_VIOLATION && id !== undefined) {
        ({ data, error } = await client.from('items').select(COLUMNS).eq('id', id).single());
      }
      if (error?.message === 'too many items') throw new TooManyItemsError({ cause: error });
      if (error) throw new Error('Could not create the item', { cause: error });
      return rowSchema.parse(data);
    },
  };
}
