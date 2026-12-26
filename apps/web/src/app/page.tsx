import Link from 'next/link';
import { config } from '@/env';
import { isDashboardOpen } from '@/dashboard-access';
import { LegalLinks } from '@/legal-page';
import { getTranslate } from '@/server/locale';

const ADMIN_PAGES = [
  ['/project', 'web.toProject'],
  ['/learn', 'web.toLearn'],
  ['/dashboard', 'web.toDashboard'],
] as const;

export default async function HomePage() {
  const t = await getTranslate();
  return (
    <main>
      <h1>{t('app.name')}</h1>
      <p>{t('web.intro')}</p>
      <ul className="lines">
        {isDashboardOpen(config) &&
          ADMIN_PAGES.map(([path, name]) => (
            <li key={path}>
              <Link href={path}>{t(name)}</Link>
            </li>
          ))}
        {config.supabase !== null && (
          <li>
            <Link href="/sign-in">{t('signIn.title')}</Link>
          </li>
        )}
      </ul>
      <LegalLinks />
    </main>
  );
}
