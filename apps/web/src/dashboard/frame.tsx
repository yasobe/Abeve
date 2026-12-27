import type { PlainMessageKey } from '@repo/shared';
import { Message } from '@repo/ui';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { config } from '@/env';
import { getTranslate } from '@/server/locale';

const PAGES = [
  ['/dashboard', 'dashboard.title'],
  ['/dashboard/users', 'dashboard.users'],
  ['/dashboard/switches', 'dashboard.switches'],
  ['/dashboard/log', 'dashboard.log'],
  ['/dashboard/jobs', 'dashboard.jobs'],
] as const satisfies readonly (readonly [string, PlainMessageKey])[];

interface FrameProps {
  title: PlainMessageKey;
  children: ReactNode;
}

/** What every page of the dashboard has around it. Not a layout, which would also be drawn for a 404. */
export async function Frame({ title, children }: FrameProps) {
  const t = await getTranslate();
  return (
    <main className="wide">
      <div className="band">
        <h1>{t(title)}</h1>
        <nav aria-label={t('dashboard.nav')}>
          {PAGES.map(([path, name]) => (
            // Without prefetch: opening the list of people is written to the log.
            <Link
              aria-current={name === title ? 'page' : undefined}
              href={path}
              key={path}
              prefetch={false}
            >
              {t(name)}
            </Link>
          ))}
        </nav>
      </div>
      {config.supabase === null && <Message>{t('status.sampleData')}</Message>}
      {children}
    </main>
  );
}
