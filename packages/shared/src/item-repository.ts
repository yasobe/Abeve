import type { Item, ItemToSave } from './item';

/** The only way apps reach Item data. Replacing the backend means one new implementation. */
export interface ItemRepository {
  /** Newest first. */
  list(): Promise<Item[]>;
  /** Safe to repeat with the same `id`: the item is created once. */
  create(input: ItemToSave): Promise<Item>;
}
