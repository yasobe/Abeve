import type { Item, NewItem } from './item';

/** The only way apps reach Item data. Replacing the backend means one new implementation. */
export interface ItemRepository {
  /** Newest first. */
  list(): Promise<Item[]>;
  create(input: NewItem): Promise<Item>;
}
