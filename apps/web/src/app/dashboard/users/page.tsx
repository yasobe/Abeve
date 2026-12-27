import { formatDate, readPage, readSearch, type PageQuery } from '@repo/shared';
import { Button, EmptyState } from '@repo/ui';
import Link from 'next/link';
import { Frame } from '@/dashboard/frame';
import { Pager } from '@/dashboard/pager';
import { SearchField } from '@/dashboard/search-field';
import { adminTitle, requireAdmin } from '@/server/admin';
import { getLocale, getTranslate } from '@/server/locale';

export const generateMetadata = () => adminTitle('dashboard.users');
export const dynamic = 'force-dynamic';

export default async function UsersPage({ searchParams }: { searchParams: Promise<PageQuery> }) {
  const { admin } = await requireAdmin();
  const query = await searchParams;
  const [search, page] = [readSearch(query), readPage(query)];
  const { total, entries } = await admin.listUsers(search, page);
  const [t, locale] = [await getTranslate(), await getLocale()];

  return (
    <Frame title="dashboard.users">
      <form>
        <SearchField defaultValue={search} label={t('users.search')} name="search" />
        <Button kind="main" label={t('users.find')} type="submit" />
      </form>
      <p className="quiet">{t('users.logged')}</p>
      <p>{t('dashboard.found', { total })}</p>
      {entries.length === 0 && <EmptyState text={t('users.empty')} />}
      <ul className="ui-list">
        {entries.map((user) => (
          <li className="row" key={user.id}>
            <Link href={`/dashboard/users/${user.id}`} prefetch={false}>
              <bdi>{user.email}</bdi>
            </Link>
            {user.displayName !== null && <p>{user.displayName}</p>}
            <p className="quiet">
              {t('users.created')}{' '}
              {user.createdAt === null
                ? t('dashboard.noValue')
                : formatDate(locale, user.createdAt)}
            </p>
            {user.isAdmin && <strong>{t('users.admin')}</strong>}
            {user.isBlocked && <strong>{t('users.blocked')}</strong>}
          </li>
        ))}
      </ul>
      <Pager page={page} path="/dashboard/users" query={{ search }} total={total} />
    </Frame>
  );
}
