'use client';

import { createTranslate, type Locale, type Translate } from '@repo/shared';
import { createContext, use, useMemo, type ReactNode } from 'react';

const TranslateContext = createContext<Translate | null>(null);

/** Every text of a component that runs in the browser goes through this. */
export function useTranslate(): Translate {
  const t = use(TranslateContext);
  if (t === null) throw new Error('This component needs a LanguageProvider above it');
  return t;
}

export function LanguageProvider({ locale, children }: { locale: Locale; children: ReactNode }) {
  const t = useMemo(() => createTranslate(locale), [locale]);
  return <TranslateContext value={t}>{children}</TranslateContext>;
}
