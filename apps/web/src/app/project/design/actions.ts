'use server';

import { lookSchema } from '@repo/shared';
import { saveLook } from '@/look';
import { requireAdmin } from '@/server/admin';

/** Next.js draws the page again after a cookie changes, in the new look. */
export async function chooseLook(look: unknown): Promise<void> {
  await requireAdmin();
  await saveLook(lookSchema.parse(look));
}
