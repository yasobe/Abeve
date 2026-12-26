'use server';

import { localeSchema } from '@repo/shared';
import { saveLocale } from '@/server/locale';

/** Next.js draws the page again after a cookie changes, in the new language. */
export async function chooseLocale(form: FormData): Promise<void> {
  const locale = localeSchema.safeParse(form.get('locale'));
  if (locale.success) await saveLocale(locale.data);
}
