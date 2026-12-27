import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from './database.types';
import type { Item } from './item';
import type { PagedItemRepository } from './item-repository';
import { createMemoryItemRepository } from './memory-item-repository';
import { createSupabaseItemRepository } from './supabase-item-repository';

const SAMPLE_ITEMS: readonly Item[] = [
  {
    id: '11111111-1111-4111-8111-111111111111',
    title: 'פריט ראשון',
    createdAt: '2026-01-02T09:00:00.000Z',
  },
  {
    id: '22222222-2222-4222-8222-222222222222',
    title: 'פריט שני',
    createdAt: '2026-01-01T09:00:00.000Z',
  },
];

/** `null` means no server is configured, and then the app shows sample data. */
export function createItemRepository(client: SupabaseClient<Database> | null): PagedItemRepository {
  return client === null
    ? createMemoryItemRepository(SAMPLE_ITEMS)
    : createSupabaseItemRepository(client);
}
