import { directionOf, LOCALE_NAMES, LOCALES } from '@repo/shared';
import { Button, Message, themeCss } from '@repo/ui';
import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { config, telemetryConfig } from '@/env';
import { LanguageProvider } from '@/language';
import { ProblemReports } from '@/problem-reports';
import { getLook } from '@/look';
import { getLocale, getTranslate } from '@/server/locale';
import { loadSwitches } from '@/server/telemetry';
import { chooseLocale } from './language-actions';
import '@repo/ui/styles.css';
import './globals.css';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslate();
  return { title: t('app.name'), description: t('app.description') };
}

export default async function RootLayout({ children }: { children: ReactNode }) {
  const locale = await getLocale();
  const t = await getTranslate();
  // Without an address nothing can be sent, so there is nothing to ask.
  const switches =
    telemetryConfig.sentry === null ? { problems: false, usage: false } : await loadSwitches();
  return (
    <html data-look={await getLook()} dir={directionOf(locale)} lang={locale}>
      <body>
        <style href="theme" precedence="default">
          {themeCss}
        </style>
        <header>
          <form action={chooseLocale}>
            {LOCALES.filter((other) => other !== locale).map((other) => (
              <span key={other} lang={other}>
                <Button
                  kind="quiet"
                  label={LOCALE_NAMES[other]}
                  name="locale"
                  type="submit"
                  value={other}
                />
              </span>
            ))}
          </form>
          {config.appEnv === 'demo' && <Message>{t('demo.banner')}</Message>}
        </header>
        <ProblemReports switches={switches} />
        <LanguageProvider locale={locale}>{children}</LanguageProvider>
      </body>
    </html>
  );
}
