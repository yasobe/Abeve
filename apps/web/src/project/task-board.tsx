'use client';

import type { PlainMessageKey } from '@repo/shared';
import type { Task } from '@repo/shared/project';
import { Button, EmptyState, Field, Message } from '@repo/ui';
import { useState, type ReactNode } from 'react';
import { Select } from '@/dashboard/fields';
import { useTranslate } from '@/language';
import { saveMark, useMarks } from './device-storage';
import { Tag } from './tag';

const SHOW = {
  open: 'tasks.showOpen',
  ready: 'tasks.showReady',
  blocked: 'tasks.showBlocked',
  marked: 'tasks.showMarked',
  done: 'tasks.showDone',
} as const satisfies Record<string, PlainMessageKey>;
type Show = keyof typeof SHOW;
const isShow = (value: string): value is Show => Object.hasOwn(SHOW, value);

export interface TaskEntry extends Pick<Task, 'number' | 'group' | 'state' | 'iphone' | 'isReady'> {
  /** Drawn on the server, so the documents are not part of the code that the browser loads. */
  heading: ReactNode;
  details: ReactNode;
}

export function TaskBoard({ entries }: { entries: readonly TaskEntry[] }) {
  const t = useTranslate();
  const markOf = useMarks();
  const [show, setShow] = useState<Show>('open');
  const [phone, setPhone] = useState('');

  const fits = ({ number, state, iphone, isReady }: TaskEntry) => {
    if (phone !== '' && iphone !== 'yes') return false;
    if (show === 'done') return state === 'done';
    if (state === 'done') return false;
    if (show === 'marked') return markOf(number).done;
    if (show === 'open') return true;
    return isReady === (show === 'ready');
  };
  const shown = entries.filter(fits);
  const groups = [...new Set(shown.map(({ group }) => group))];

  return (
    <>
      <div className="filters">
        <Select
          label={t('tasks.show')}
          onChange={(value) => {
            if (isShow(value)) setShow(value);
          }}
          options={Object.entries(SHOW).map(([value, name]) => ({ value, label: t(name) }))}
          value={show}
        />
        <Select
          label={t('tasks.phone')}
          onChange={setPhone}
          options={[
            { value: '', label: t('tasks.phoneAll') },
            { value: 'yes', label: t('tasks.phoneOnly') },
          ]}
          value={phone}
        />
      </div>
      <p className="quiet" role="status">
        {t('tasks.found', { total: shown.length })}
      </p>
      {shown.length === 0 && (
        <EmptyState text={t('tasks.empty')}>
          <Button
            label={t('tasks.showOpen')}
            onPress={() => {
              setShow('open');
              setPhone('');
            }}
          />
        </EmptyState>
      )}
      {groups.map((group) => (
        <section key={group}>
          <h2 dir="rtl" lang="he">
            {group}
          </h2>
          <ul className="lines">
            {shown
              .filter((entry) => entry.group === group)
              .map((entry) => (
                <TaskRow entry={entry} key={entry.number} mark={markOf(entry.number)} />
              ))}
          </ul>
        </section>
      ))}
    </>
  );
}

function TaskRow({
  entry: { number, heading, details, state },
  mark,
}: {
  entry: TaskEntry;
  mark: { done: boolean; note: string };
}) {
  const t = useTranslate();
  const [isSaved, setSaved] = useState(true);
  const save = (change: Partial<typeof mark>) => {
    setSaved(saveMark(number, change));
  };
  return (
    <li id={`task-${number}`}>
      {heading}
      {state !== 'done' && mark.done && (
        <p>
          <Tag>{t('tasks.marked')}</Tag>
        </p>
      )}
      {mark.note !== '' && (
        <p>
          {t('tasks.note')}: <bdi>{mark.note}</bdi>
        </p>
      )}
      <details>
        <summary>{t('tasks.details')}</summary>
        {details}
        <Field
          label={t('tasks.note')}
          onChangeText={(note) => {
            save({ note });
          }}
          value={mark.note}
        />
      </details>
      {state !== 'done' && (
        <Button
          label={t(mark.done ? 'tasks.unmark' : 'tasks.mark')}
          onPress={() => {
            save({ done: !mark.done });
          }}
        />
      )}
      {!isSaved && <Message kind="problem">{t('tasks.notSaved')}</Message>}
    </li>
  );
}

/** On other pages, so a task that was marked does not look forgotten. */
export function MarkedTag({ task }: { task: number }) {
  const t = useTranslate();
  return useMarks()(task).done && <Tag>{t('tasks.marked')}</Tag>;
}
