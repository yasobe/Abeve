import { ADMIN_PAGE_SIZE } from '@repo/shared';
import Link from 'next/link';
import { getTranslate } from '@/server/locale';

interface PagerProps {
  path: string;
  /** The rest of the address, so a filter stays on the next page. */
  query: Record<string, string | null>;
  page: number;
  total: number;
}

export async function Pager({ path, query, page, total }: PagerProps) {
  const t = await getTranslate();
  const pages = Math.max(1, Math.ceil(total / ADMIN_PAGE_SIZE));
  if (pages === 1 && page === 1) return null;
  const addressOf = (next: number) => {
    const values = Object.entries(query).filter(
      (entry): entry is [string, string] => entry[1] !== null && entry[1] !== '',
    );
    return `${path}?${new URLSearchParams([...values, ['page', String(next)]]).toString()}`;
  };
  return (
    <nav aria-label={t('dashboard.page', { page, pages })}>
      {page > 1 && (
        <Link href={addressOf(Math.min(page - 1, pages))} prefetch={false}>
          {t('dashboard.previous')}
        </Link>
      )}
      <p>{t('dashboard.page', { page, pages })}</p>
      {page < pages && (
        <Link href={addressOf(page + 1)} prefetch={false}>
          {t('dashboard.next')}
        </Link>
      )}
    </nav>
  );
}
