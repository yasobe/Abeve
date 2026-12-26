import { formatDate } from '@repo/shared';
import { EmptyState, ItemCard, List } from '@repo/ui';
import { Frame } from '@/dashboard/frame';
import { adminTitle, requireAdmin } from '@/server/admin';
import { getLocale, getTranslate } from '@/server/locale';

export const generateMetadata = () => adminTitle('dashboard.title');
// User data must never be baked into the build.
export const dynamic = 'force-dynamic';

export default async function DashboardPage() {
  const { items } = await requireAdmin();
  const entries = await items.list();
  const [t, locale] = [await getTranslate(), await getLocale()];

  return (
    <Frame title="dashboard.title">
      <h2>{t('items.title')}</h2>
      <List
        empty={<EmptyState text={t('items.empty')} />}
        entries={entries}
        keyOf={(item) => item.id}
        renderEntry={(item) => (
          <ItemCard subtitle={formatDate(locale, item.createdAt)} title={item.title} />
        )}
      />
    </Frame>
  );
}
