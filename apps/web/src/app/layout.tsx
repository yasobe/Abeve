import { directionOf, LOCALE_NAMES, LOCALES } from '@repo/shared';
import { Button, themeCss } from '@repo/ui';
import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import '@/env';
import { LanguageProvider } from '@/language';
import { getLocale, getTranslate } from '@/server/locale';
import { chooseLocale } from './language-actions';
import './globals.css';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslate();
  return { title: t('app.name'), description: t('app.description') };
}

export default async function RootLayout({ children }: { children: ReactNode }) {
  const locale = await getLocale();
  return (
    <html lang={locale} dir={directionOf(locale)}>
      <body>
        <style href="theme" precedence="default">
          {themeCss}
        </style>
        <header>
          <form action={chooseLocale}>
            {LOCALES.filter((other) => other !== locale).map((other) => (
              <span key={other} lang={other}>
                <Button label={LOCALE_NAMES[other]} name="locale" type="submit" value={other} />
              </span>
            ))}
          </form>
        </header>
        <LanguageProvider locale={locale}>{children}</LanguageProvider>
      </body>
    </html>
  );
}
