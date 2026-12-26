import { createClient } from '@supabase/supabase-js';
import type { Database } from './database.types';
import type { AppConfig } from './env';
import type { Item } from './item';
import type { ItemRepository } from './item-repository';
import { createMemoryItemRepository } from './memory-item-repository';
import { createSupabaseItemRepository } from './supabase-item-repository';

const SAMPLE_ITEMS: readonly Item[] = [
  {
    id: '11111111-1111-4111-8111-111111111111',
    title: 'Item ראשון',
    createdAt: '2026-01-02T09:00:00.000Z',
  },
  {
    id: '22222222-2222-4222-8222-222222222222',
    title: 'Item שני',
    createdAt: '2026-01-01T09:00:00.000Z',
  },
];

export function createItemRepository(config: AppConfig): ItemRepository {
  if (config.supabase === null) return createMemoryItemRepository(SAMPLE_ITEMS);
  const { url, publishableKey } = config.supabase;
  // Sign-in is not built yet, so there is no session to keep.
  const client = createClient<Database>(url, publishableKey, { auth: { persistSession: false } });
  return createSupabaseItemRepository(client);
}
