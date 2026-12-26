import Link from 'next/link';
import { config } from '@/env';
import { isDashboardOpen } from '@/dashboard-access';
import { LegalLinks } from '@/legal-page';
import { getTranslate } from '@/server/locale';

export default async function HomePage() {
  const t = await getTranslate();
  return (
    <main>
      <h1>{t('app.name')}</h1>
      <p>{t('web.intro')}</p>
      {isDashboardOpen(config) && <Link href="/dashboard">{t('web.toDashboard')}</Link>}
      {config.supabase !== null && <Link href="/sign-in">{t('signIn.title')}</Link>}
      <LegalLinks />
    </main>
  );
}
