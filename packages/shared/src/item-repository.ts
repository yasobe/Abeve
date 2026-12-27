import { MAX_ITEMS, type Item, type ItemPage, type ItemPageRequest, type ItemToSave } from './item';

/** The only way apps reach Item data. Replacing the backend means one new implementation. */
export interface ItemRepository {
  /** Newest first. */
  list(): Promise<Item[]>;
  /** Safe to repeat with the same `id`: the item is created once. Fails with `TooManyItemsError`. */
  create(input: ItemToSave): Promise<Item>;
}

/** Apart, so that a screen that needs only the list does not have to know about pages. */
export interface PagedItemRepository extends ItemRepository {
  /** One part of the list, newest first. */
  listPage(request?: ItemPageRequest): Promise<ItemPage>;
}

/** Trying again does not help. Something has to be deleted first. */
export class TooManyItemsError extends Error {
  override name = 'TooManyItemsError';
  constructor(options?: ErrorOptions) {
    super(`A person has at most ${MAX_ITEMS} items`, options);
  }
}
