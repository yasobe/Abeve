import { formatDate, type PlainMessageKey } from '@repo/shared';
import type { Source } from '@repo/shared/project';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { getLocale, getTranslate } from '@/server/locale';
import { Hebrew } from './blocks';

type Pages = readonly (readonly [string, PlainMessageKey])[];
const AREAS = {
  project: {
    label: 'project.nav',
    pages: [
      ['/project', 'project.title'],
      ['/project/tasks', 'tasks.title'],
      ['/project/stages', 'stages.title'],
      ['/project/control', 'control.title'],
      ['/project/design', 'design.title'],
      ['/learn', 'learn.title'],
    ],
  },
  learn: {
    label: 'learn.nav',
    pages: [
      ['/learn', 'learn.title'],
      ['/learn/map', 'learn.map'],
      ['/learn/glossary', 'learn.glossary'],
      ['/learn/practice', 'learn.practice'],
      ['/project', 'project.title'],
    ],
  },
} as const satisfies Record<string, { label: PlainMessageKey; pages: Pages }>;

interface FrameProps {
  area: keyof typeof AREAS;
  /** The page of the menu that is open. A lesson is in none of them. */
  path?: string;
  /** A text of the site, or a title that was written in a document. */
  title: PlainMessageKey | { hebrew: string };
  children: ReactNode;
}

/** What every page has around it. Not a layout, which would also be drawn for a 404. */
export async function Frame({ area, path, title, children }: FrameProps) {
  const [t, locale] = [await getTranslate(), await getLocale()];
  const { label, pages } = AREAS[area];
  return (
    <main>
      <div className="band">
        <h1>{typeof title === 'string' ? t(title) : <Hebrew inline>{title.hebrew}</Hebrew>}</h1>
        <nav aria-label={t(label)}>
          {pages.map(([address, name]) => (
            <Link
              aria-current={address === path ? 'page' : undefined}
              href={address}
              key={address}
              prefetch={false}
            >
              {t(name)}
            </Link>
          ))}
        </nav>
      </div>
      {locale !== 'he' && <p className="quiet">{t('project.hebrewOnly')}</p>}
      {children}
    </main>
  );
}

/** Where the lines above came from. A document without a date says that it is not known. */
export async function SourceLine({ of: { path, updated } }: { of: Source }) {
  const [t, locale] = [await getTranslate(), await getLocale()];
  const date = updated === null ? t('project.unknown') : formatDate(locale, updated);
  return <p className="quiet">{t('project.source', { path, date })}</p>;
}
