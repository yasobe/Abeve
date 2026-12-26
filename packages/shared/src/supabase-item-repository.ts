import type { SupabaseClient } from '@supabase/supabase-js';
import { z } from 'zod';
import type { Database } from './database.types';
import { itemSchema, newItemSchema } from './item';
import type { ItemRepository } from './item-repository';

const COLUMNS = 'id, title, created_at';

const rowSchema = z
  .object({ id: z.string(), title: z.string(), created_at: z.string() })
  .transform((row) => ({ id: row.id, title: row.title, createdAt: row.created_at }))
  .pipe(itemSchema);

/** Row Level Security limits every query to rows owned by the signed-in user. */
export function createSupabaseItemRepository(client: SupabaseClient<Database>): ItemRepository {
  return {
    list: async () => {
      const { data, error } = await client
        .from('items')
        .select(COLUMNS)
        .order('created_at', { ascending: false });
      if (error) throw new Error('Could not load items', { cause: error });
      return z.array(rowSchema).parse(data);
    },
    create: async (input) => {
      const { title } = newItemSchema.parse(input);
      const { data, error } = await client.from('items').insert({ title }).select(COLUMNS).single();
      if (error) throw new Error('Could not create the item', { cause: error });
      return rowSchema.parse(data);
    },
  };
}
