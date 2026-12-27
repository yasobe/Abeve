import {
  formatTime,
  JOB_STATUSES,
  readJobStatus,
  readPage,
  scrubText,
  type PageQuery,
} from '@repo/shared';
import { Button, EmptyState } from '@repo/ui';
import { ConfirmAction } from '@/dashboard/confirm-action';
import { Select } from '@/dashboard/fields';
import { Frame } from '@/dashboard/frame';
import { Pager } from '@/dashboard/pager';
import { adminTitle, requireAdmin } from '@/server/admin';
import { getLocale, getTranslate } from '@/server/locale';
import { retryJob } from '../actions';

export const generateMetadata = () => adminTitle('dashboard.jobs');
export const dynamic = 'force-dynamic';

export default async function JobsPage({ searchParams }: { searchParams: Promise<PageQuery> }) {
  const { admin } = await requireAdmin();
  const query = await searchParams;
  const [status, page] = [readJobStatus(query), readPage(query)];
  const { counts, jobs } = await admin.listJobs(status, page);
  const [t, locale] = [await getTranslate(), await getLocale()];
  const all = JOB_STATUSES.reduce((sum, one) => sum + counts[one], 0);

  return (
    <Frame title="dashboard.jobs">
      <form className="filters">
        <Select
          defaultValue={status ?? ''}
          label={t('jobs.status')}
          name="status"
          options={[
            { value: '', label: `${t('dashboard.all')} (${all})` },
            ...JOB_STATUSES.map((value) => ({
              value,
              label: `${t(`jobs.${value}`)} (${counts[value]})`,
            })),
          ]}
        />
        <Button kind="main" label={t('dashboard.filter')} type="submit" />
      </form>
      {jobs.length === 0 && <EmptyState text={t('jobs.empty')} />}
      <ul className="ui-list">
        {jobs.map((job) => (
          <li className="row" key={job.id}>
            <h2>
              <bdi>{job.kind}</bdi>
            </h2>
            <strong>{t(`jobs.${job.status}`)}</strong>
            <p>{t('jobs.attempts', { attempts: job.attempts })}</p>
            {/* What a service answered may hold an address. An admin does not need it here. */}
            {job.lastError !== null && (
              <p className="quiet">
                <code dir="ltr">{scrubText(job.lastError)}</code>
              </p>
            )}
            <p className="quiet">
              {t('jobs.created', { date: formatTime(locale, job.createdAt) })}
            </p>
            {job.status === 'queued' && (
              <p className="quiet">{t('jobs.next', { date: formatTime(locale, job.runAt) })}</p>
            )}
            {job.finishedAt !== null && (
              <p className="quiet">
                {t('jobs.finished', { date: formatTime(locale, job.finishedAt) })}
              </p>
            )}
            {job.status === 'dead' && (
              <ConfirmAction
                action={retryJob.bind(null, job.id)}
                confirmLabel={t('jobs.retryConfirm')}
                label={t('jobs.retry')}
                text={t('jobs.retryText')}
              />
            )}
          </li>
        ))}
      </ul>
      <Pager
        page={page}
        path="/dashboard/jobs"
        query={{ status }}
        total={status === null ? all : counts[status]}
      />
    </Frame>
  );
}
