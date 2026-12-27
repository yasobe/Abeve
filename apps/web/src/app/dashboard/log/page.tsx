import { formatTime, LOG_KINDS, readLogFilter, type LogKind, type PageQuery } from '@repo/shared';
import { Button, DateField, EmptyState } from '@repo/ui';
import Link from 'next/link';
import { Select } from '@/dashboard/fields';
import { Frame } from '@/dashboard/frame';
import { describeDetails } from '@/dashboard/log-details';
import { Pager } from '@/dashboard/pager';
import { adminTitle, requireAdmin } from '@/server/admin';
import { getLocale, getTranslate } from '@/server/locale';

export const generateMetadata = () => adminTitle('dashboard.log');
export const dynamic = 'force-dynamic';

export default async function LogPage({ searchParams }: { searchParams: Promise<PageQuery> }) {
  const { admin } = await requireAdmin();
  const filter = readLogFilter(await searchParams);
  const { kind, from, until, page } = filter;
  const { total, entries } = await admin.readLog(filter);
  const [t, locale] = [await getTranslate(), await getLocale()];
  const kinds = Object.keys(LOG_KINDS) as LogKind[];

  return (
    <Frame title="dashboard.log">
      <p className="quiet">{t('log.note')}</p>
      <form className="filters">
        <Select
          defaultValue={kind ?? ''}
          label={t('log.kind')}
          name="kind"
          options={[
            { value: '', label: t('dashboard.all') },
            ...kinds.map((value) => ({ value, label: t(`log.${value}`) })),
          ]}
        />
        <DateField defaultValue={from ?? ''} label={t('log.from')} name="from" />
        <DateField defaultValue={until ?? ''} label={t('log.until')} name="until" />
        <Button kind="main" label={t('dashboard.filter')} type="submit" />
      </form>
      <Link href="/dashboard/log" prefetch={false}>
        {t('dashboard.clear')}
      </Link>
      <p>{t('dashboard.found', { total })}</p>
      {entries.length === 0 && <EmptyState text={t('log.empty')} />}
      <ul className="ui-list">
        {entries.map((entry) => (
          <li className="row" key={entry.id}>
            <h2>{entry.kind === null ? <bdi>{entry.action}</bdi> : t(`log.${entry.kind}`)}</h2>
            {describeDetails(t, entry).map((detail) => (
              <p key={detail}>{detail}</p>
            ))}
            {entry.targetId !== null && <p>{t('log.target', { target: entry.targetId })}</p>}
            <p className="quiet">
              <bdi>{entry.actorEmail ?? t('log.system')}</bdi>
            </p>
            <p className="quiet">{formatTime(locale, entry.createdAt)}</p>
          </li>
        ))}
      </ul>
      <Pager page={page} path="/dashboard/log" query={{ kind, from, until }} total={total} />
    </Frame>
  );
}
