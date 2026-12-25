import { z } from 'zod';

// Item is a neutral placeholder entity. Replace it once the product is known.

/** Keep in sync with the check constraint in supabase/migrations. */
export const ITEM_TITLE_MAX = 120;

export const newItemSchema = z.object({
  title: z.string().trim().min(1).max(ITEM_TITLE_MAX),
});

export const itemSchema = newItemSchema.extend({
  id: z.uuid(),
  createdAt: z.iso.datetime({ offset: true }),
});

export type NewItem = z.infer<typeof newItemSchema>;
export type Item = z.infer<typeof itemSchema>;
