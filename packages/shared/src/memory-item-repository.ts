import { newItemSchema, type Item } from './item';
import type { ItemRepository } from './item-repository';

/** LOCAL SUBSTITUTE: used only in development, until a Supabase project is configured. */
export function createMemoryItemRepository(initial: readonly Item[] = []): ItemRepository {
  let items = [...initial];
  let nextId = 1;

  return {
    list: () => Promise.resolve([...items]),
    create: async (input) => {
      const { title } = await newItemSchema.parseAsync(input);
      const item: Item = {
        id: `00000000-0000-4000-8000-${String(nextId++).padStart(12, '0')}`,
        title,
        createdAt: new Date().toISOString(),
      };
      items = [item, ...items];
      return item;
    },
  };
}
