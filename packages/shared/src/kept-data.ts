import { z } from 'zod';
import { itemSchema } from './item';
import { userSettingsSchema } from './user-settings';

const keptDataSchema = z.object({
  userId: z.string().min(1),
  /** The first page of the list. */
  items: z.object({ items: z.array(itemSchema), hasMore: z.boolean() }).optional(),
  settings: userSettingsSchema.optional(),
});
/** What a device keeps of the account of one person, so the app opens with it. */
export type KeptData = z.infer<typeof keptDataSchema>;

/** `null` when it is damaged, comes from an older version, or belongs to someone else. */
export function readKeptData(text: string, userId: string): KeptData | null {
  try {
    const kept = keptDataSchema.parse(JSON.parse(text));
    return kept.userId === userId ? kept : null;
  } catch {
    return null;
  }
}
