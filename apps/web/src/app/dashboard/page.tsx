import { formatDate } from '@repo/shared';
import { EmptyState, ItemCard, List, Message } from '@repo/ui';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { config } from '@/env';
import { getDashboardItems } from '@/server/dashboard-items';
import { getLocale, getTranslate } from '@/server/locale';

/** The title would also tell everyone else that the page exists. */
export async function generateMetadata(): Promise<Metadata> {
  if ((await getDashboardItems()) === null) return {};
  return { title: (await getTranslate())('dashboard.title') };
}

// User data must never be baked into the build.
export const dynamic = 'force-dynamic';

export default async function DashboardPage() {
  // To everyone who is not an admin, the page does not exist.
  const repository = await getDashboardItems();
  if (repository === null) notFound();
  const items = await repository.list();
  const [t, locale] = [await getTranslate(), await getLocale()];

  return (
    <main>
      <h1>{t('dashboard.title')}</h1>
      {config.supabase === null && <Message>{t('status.sampleData')}</Message>}
      <List
        empty={<EmptyState text={t('items.empty')} />}
        entries={items}
        keyOf={(item) => item.id}
        renderEntry={(item) => (
          <ItemCard subtitle={formatDate(locale, item.createdAt)} title={item.title} />
        )}
      />
    </main>
  );
}
