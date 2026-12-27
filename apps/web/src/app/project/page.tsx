import { BarChart, Message } from '@repo/ui';
import Link from 'next/link';
import { Blocks, Hebrew, Words } from '@/project/blocks';
import { project } from '@/project/content';
import { Frame, SourceLine } from '@/project/frame';
import { StageTag } from '@/project/states';
import { MarkedTag } from '@/project/task-board';
import { TaskLinks } from '@/project/task-links';
import { adminTitle, requireAdmin } from '@/server/admin';
import { getTranslate } from '@/server/locale';

export const dynamic = 'force-dynamic';
export const generateMetadata = () => adminTitle('project.title');

export default async function ProjectPage() {
  await requireAdmin();
  const t = await getTranslate();
  const { sources, stages, tasks, blockers, next, demo, done, notYet } = project;

  const open = tasks.filter(({ state }) => state !== 'done');
  const waiting = open.filter(({ state, isReady }) => state === 'open' && isReady);
  const byState = (['open', 'later', 'done', 'unknown'] as const)
    .map((state) => ({
      label: t(state === 'unknown' ? 'tasks.stateUnknown' : `tasks.${state}`),
      value: tasks.filter((task) => task.state === state).length,
    }))
    .filter(({ value }) => value > 0);
  const merged = stages.filter(({ state }) => state === 'merged').length;
  const current = stages.find(({ state }) => state !== 'merged');
  const progress = t('project.merged', { count: merged, total: stages.length });

  return (
    <Frame area="project" path="/project" title="project.title">
      <Message>
        {t('project.about')} <Link href="/dashboard">{t('dashboard.title')}</Link>
      </Message>

      <section>
        <h2>{t('project.waiting')}</h2>
        {waiting.length === 0 && <p>{t('project.waitingNone')}</p>}
        <ol className="lines">
          {waiting.map(({ number, title }) => (
            <li key={number}>
              <Link href={`/project/tasks#task-${number}`} prefetch={false}>
                {number}. <Hebrew inline>{title}</Hebrew>
              </Link>{' '}
              <MarkedTag task={number} />
            </li>
          ))}
        </ol>
        <p>
          <Link href="/project/tasks">{t('project.allTasks', { total: open.length })}</Link>
        </p>
        <BarChart bars={byState} title={t('project.byState')} />
        <SourceLine of={sources.tasks} />
      </section>

      <section>
        <h2>{t('project.where')}</h2>
        {current ? (
          <>
            <p>
              <Link href={`/project/stages#stage-${current.number}`} prefetch={false}>
                {t('project.current', { number: current.number })}.{' '}
                <Hebrew inline>{current.name}</Hebrew>
              </Link>{' '}
              <StageTag state={current.state} />
            </p>
            <Hebrew>
              <p>
                <Words of={current.goal} />
              </p>
            </Hebrew>
            {current.work && <SourceLine of={current.work.source} />}
          </>
        ) : (
          <p>{t('project.allDone')}</p>
        )}
        <p>{progress}</p>
        <progress aria-label={progress} max={stages.length} value={merged} />
        <h3>{t('project.next')}</h3>
        <Hebrew>
          <p>
            <Words of={next} />
          </p>
        </Hebrew>
        <h3>{t('project.demo')}</h3>
        <Hebrew>
          <p>
            <Words of={demo} />
          </p>
        </Hebrew>
        <SourceLine of={sources.status} />
      </section>

      <section>
        <h2>{t('project.blocked')}</h2>
        {blockers.length === 0 && <p>{t('project.blockedNone')}</p>}
        <ul className="lines">
          {blockers.map(({ what, why, tasks: numbers }, i) => (
            <li key={i}>
              <Hebrew>
                <strong>
                  <Words of={what} />
                </strong>
                <p>
                  <Words of={why} />
                </p>
              </Hebrew>
              <TaskLinks numbers={numbers} />
            </li>
          ))}
        </ul>
        <SourceLine of={sources.status} />
      </section>

      <details>
        <summary>{t('project.done')}</summary>
        <Hebrew>
          <Blocks of={done} />
        </Hebrew>
      </details>
      <details>
        <summary>{t('project.notYet')}</summary>
        <Hebrew>
          <Blocks of={notYet} />
        </Hebrew>
      </details>
      <p className="quiet">{t('project.built')}</p>
    </Frame>
  );
}
