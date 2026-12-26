import 'server-only';
import { createTranslate, DEFAULT_LOCALE, localeSchema, type Locale } from '@repo/shared';
import { cookies } from 'next/headers';
import { config } from '@/env';

const COOKIE = 'locale';
const YEAR_SECONDS = 365 * 24 * 60 * 60;

/** The language this visitor chose. Hebrew until then. */
export async function getLocale(): Promise<Locale> {
  const stored = (await cookies()).get(COOKIE)?.value;
  return localeSchema.catch(DEFAULT_LOCALE).parse(stored);
}

export async function saveLocale(locale: Locale): Promise<void> {
  (await cookies()).set(COOKIE, locale, {
    httpOnly: true,
    maxAge: YEAR_SECONDS,
    sameSite: 'lax',
    secure: config.appEnv !== 'development',
  });
}

/** For pages. Components in the browser use `useTranslate` from language.tsx. */
export const getTranslate = async () => createTranslate(await getLocale());
