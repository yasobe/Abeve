import { z } from 'zod';

// Item is a neutral placeholder entity. Replace it once the product is known.

/** Keep in sync with the check constraint in supabase/migrations. */
export const ITEM_TITLE_MAX = 120;

/**
 * For each person. Keep in sync with private.limit_items() in supabase/migrations. Not above `max_rows`
 * of the API, or `list` would silently leave items out.
 */
export const MAX_ITEMS = 1000;

/** Keep in sync with public.list_items() in supabase/migrations. */
export const ITEM_PAGE_SIZE = 20;
export const ITEM_PAGE_MAX = 100;

export const newItemSchema = z.object({
  title: z
    .string()
    .trim()
    .min(1)
    // Counts characters like the database does. `length` would count most emoji twice.
    .refine((title) => Array.from(title).length <= ITEM_TITLE_MAX, 'Title is too long'),
});

/** With an id from the app, saving the same item again after a lost answer does not create a second one. */
export const itemToSaveSchema = newItemSchema.extend({ id: z.uuid().optional() });

export const itemSchema = newItemSchema.extend({
  id: z.uuid(),
  createdAt: z.iso.datetime({ offset: true }),
});

export const itemPageRequestSchema = z.object({
  /** Part of a title. Large and small letters are the same. */
  search: z.string().trim().max(ITEM_TITLE_MAX).default(''),
  /** The last item that is already shown. Without it: the first page. */
  after: itemSchema.pick({ id: true, createdAt: true }).optional(),
  size: z.int().min(1).max(ITEM_PAGE_MAX).default(ITEM_PAGE_SIZE),
});

export type ItemPageRequest = z.input<typeof itemPageRequestSchema>;
export interface ItemPage {
  items: Item[];
  /** There are older items that match. Ask again with `after`: the last one of `items`. */
  hasMore: boolean;
}

export type NewItem = z.infer<typeof newItemSchema>;
export type ItemToSave = z.infer<typeof itemToSaveSchema>;
export type Item = z.infer<typeof itemSchema>;
