import { LEGAL_PAGES, type LegalPageName } from '@repo/shared';
import { Message } from '@repo/ui';
import type { Metadata } from 'next';
import Link from 'next/link';
import { getTranslate } from '@/server/locale';

const PATHS: Record<LegalPageName, string> = {
  privacy: '/privacy',
  terms: '/terms',
  deleteAccount: '/delete-account',
};
const NAMES = ['privacy', 'terms', 'deleteAccount'] as const;

export async function LegalLinks() {
  const t = await getTranslate();
  return (
    <nav aria-label={t('legal.nav')}>
      {NAMES.map((name) => (
        <Link href={PATHS[name]} key={name}>
          {t(LEGAL_PAGES[name].title)}
        </Link>
      ))}
    </nav>
  );
}

export const legalMetadata = (name: LegalPageName) => async (): Promise<Metadata> => ({
  title: (await getTranslate())(LEGAL_PAGES[name].title),
  // A draft must not be found in a search. Remove this when a lawyer approved the text.
  robots: { index: false },
});

export async function LegalPage({ name }: { name: LegalPageName }) {
  const t = await getTranslate();
  const { title, sections } = LEGAL_PAGES[name];
  return (
    <main>
      <h1>{t(title)}</h1>
      <Message>{t('legal.draft')}</Message>
      {sections.map((section) => (
        <section key={section.title}>
          <h2>{t(section.title)}</h2>
          {section.texts.map((text) => (
            <p key={text}>{t(text)}</p>
          ))}
        </section>
      ))}
      <LegalLinks />
    </main>
  );
}
