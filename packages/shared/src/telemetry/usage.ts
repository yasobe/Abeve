import { z } from 'zod';
import { RETURN_PATHS } from '../return-path';

/**
 * Everything that may be measured. An event has a fixed list of values and no free text, so what a
 * person typed cannot get in. A new event is added here first.
 */
export const usageEventSchema = z.discriminatedUnion('name', [
  z.strictObject({
    name: z.literal('screen_opened'),
    screen: z.enum([...RETURN_PATHS, 'other']),
  }),
  z.strictObject({ name: z.literal('item_created') }),
]);
export type UsageEvent = z.infer<typeof usageEventSchema>;
