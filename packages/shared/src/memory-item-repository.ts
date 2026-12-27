import { itemPageRequestSchema, itemToSaveSchema, MAX_ITEMS, type Item } from './item';
import { TooManyItemsError, type PagedItemRepository } from './item-repository';

/** LOCAL SUBSTITUTE: used only in development, until a Supabase project is configured. */
export function createMemoryItemRepository(initial: readonly Item[] = []): PagedItemRepository {
  let items = [...initial];
  let nextId = 1;

  return {
    list: () => Promise.resolve([...items]),
    listPage: async (request = {}) => {
      const { search, after, size } = await itemPageRequestSchema.parseAsync(request);
      // Nothing is ever deleted here, so the last item that was shown is still in the list.
      const start = after ? items.findIndex(({ id }) => id === after.id) + 1 : 0;
      const found = items
        .slice(start)
        .filter(({ title }) => title.toLowerCase().includes(search.toLowerCase()));
      return { items: found.slice(0, size), hasMore: found.length > size };
    },
    create: async (input) => {
      const { id, title } = await itemToSaveSchema.parseAsync(input);
      const saved = items.find((item) => item.id === id);
      if (saved) return saved;
      if (items.length >= MAX_ITEMS) throw new TooManyItemsError();
      const item: Item = {
        id: id ?? `00000000-0000-4000-8000-${String(nextId++).padStart(12, '0')}`,
        title,
        createdAt: new Date().toISOString(),
      };
      items = [item, ...items];
      return item;
    },
  };
}
