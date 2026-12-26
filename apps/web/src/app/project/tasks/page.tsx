import type { PlainMessageKey } from '@repo/shared';
import type { Inline, Task } from '@repo/shared/project';
import { Message } from '@repo/ui';
import { Fragment, type ReactNode } from 'react';
import { Blocks, Hebrew, Words } from '@/project/blocks';
import { project } from '@/project/content';
import { Frame, SourceLine } from '@/project/frame';
import { IphoneTag, TaskTag } from '@/project/states';
import { TaskBoard } from '@/project/task-board';
import { TaskLinks } from '@/project/task-links';
import { adminTitle, requireAdmin } from '@/server/admin';
import { getTranslate } from '@/server/locale';

export const dynamic = 'force-dynamic';
export const generateMetadata = () => adminTitle('tasks.title');

export default async function TasksPage() {
  await requireAdmin();
  const t = await getTranslate();
  return (
    <Frame area="project" path="/project/tasks" title="tasks.title">
      <Message>{t('tasks.local')}</Message>
      <TaskBoard
        entries={project.tasks.map((task) => ({
          number: task.number,
          group: task.group,
          state: task.state,
          iphone: task.iphone,
          isReady: task.isReady,
          heading: <TaskHeading task={task} />,
          details: <TaskDetails task={task} />,
        }))}
      />
      <SourceLine of={project.sources.tasks} />
    </Frame>
  );
}

async function TaskHeading({
  task: { number, title, state, iphone, needs, isReady, why },
}: TaskProps) {
  const t = await getTranslate();
  return (
    <>
      <h3>
        {number}. <Hebrew inline>{title}</Hebrew>
      </h3>
      <p>
        <TaskTag state={state} /> <IphoneTag answer={iphone} />
      </p>
      <p className="quiet">{t('tasks.why')}</p>
      <Hebrew>
        <p>
          <Words of={why} />
        </p>
      </Hebrew>
      {!isReady && state !== 'done' && (
        <p>
          {t('tasks.needs')}: <Needs needs={needs} />
        </p>
      )}
    </>
  );
}
interface TaskProps {
  task: Task;
}

/** One of the groups is enough, and in a group every task has to be done. */
async function Needs({ needs }: Pick<Task, 'needs'>) {
  const t = await getTranslate();
  return (
    <>
      {needs.length === 0 && t('tasks.needsNothing')}
      {needs.map((group, i) => (
        <Fragment key={i}>
          {i > 0 && ` ${t('tasks.or')} `}
          <TaskLinks numbers={group} />
        </Fragment>
      ))}
    </>
  );
}

async function TaskDetails({ task }: TaskProps) {
  const t = await getTranslate();
  const { opens, steps, needsNote, meanwhile, stateNote, iphoneNote, cost, when } = task;
  const facts: readonly (readonly [PlainMessageKey, Inline[] | null])[] = [
    ['tasks.meanwhile', meanwhile],
    ['tasks.state', stateNote],
    ['tasks.phoneFact', iphoneNote],
    ['tasks.cost', cost],
    ['tasks.when', when],
  ];
  return (
    <>
      <dl className="facts">
        <Fact name={t('tasks.needs')}>
          {needsNote ? (
            <Hebrew>
              <Words of={needsNote} />
            </Hebrew>
          ) : (
            <Needs needs={task.needs} />
          )}
        </Fact>
        <Fact name={t('tasks.opens')}>
          {opens.length === 0 ? t('tasks.opensNothing') : <TaskLinks numbers={opens} />}
        </Fact>
        {facts.map(
          ([name, words]) =>
            words && (
              <Fact key={name} name={t(name)}>
                <Hebrew>
                  <Words of={words} />
                </Hebrew>
              </Fact>
            ),
        )}
      </dl>
      <h4>{t('tasks.steps')}</h4>
      <Hebrew>
        <Blocks of={steps} />
      </Hebrew>
    </>
  );
}

const Fact = ({ name, children }: { name: string; children: ReactNode }) => (
  <div>
    <dt>{name}</dt>
    <dd>{children}</dd>
  </div>
);
