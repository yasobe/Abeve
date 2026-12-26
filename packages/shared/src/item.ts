import { z } from 'zod';

// Item is a neutral placeholder entity. Replace it once the product is known.

/** Keep in sync with the check constraint in supabase/migrations. */
export const ITEM_TITLE_MAX = 120;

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

export type NewItem = z.infer<typeof newItemSchema>;
export type ItemToSave = z.infer<typeof itemToSaveSchema>;
export type Item = z.infer<typeof itemSchema>;
