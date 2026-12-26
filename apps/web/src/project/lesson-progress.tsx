'use client';

import { Button, Loading, Message } from '@repo/ui';
import Link from 'next/link';
import { useState } from 'react';
import { useTranslate } from '@/language';
import { saveFinished, useFinished, useIsAsked } from './device-storage';
import { Tag } from './tag';

export interface LessonName {
  slug: string;
  title: string;
}

/** How many lessons are left, and the one to continue with. */
export function LessonProgress({ lessons }: { lessons: readonly LessonName[] }) {
  const t = useTranslate();
  const finished = useFinished();
  if (!useIsAsked()) return <Loading label={t('status.loading')} />;

  const left = lessons.filter(({ slug }) => !finished.includes(slug));
  const [next] = left;
  const [done, total] = [lessons.length - left.length, lessons.length];
  const text = t('learn.progress', { done, total, left: left.length });
  return (
    <>
      <p role="status">{text}</p>
      <progress aria-label={text} max={total} value={done} />
      {next ? (
        <p>
          {t('learn.continue')} <LessonLink lesson={next} />
        </p>
      ) : (
        <p>
          {t('learn.all')} <Link href="/learn/practice">{t('learn.practice')}</Link>
        </p>
      )}
    </>
  );
}

export function LessonLink({ lesson: { slug, title } }: { lesson: LessonName }) {
  return (
    <Link href={`/learn/${slug}`} prefetch={false}>
      <span dir="rtl" lang="he">
        {title}
      </span>
    </Link>
  );
}

export function FinishedTag({ lesson }: { lesson: string }) {
  const t = useTranslate();
  return useFinished().includes(lesson) && <Tag>{t('learn.finished')}</Tag>;
}

export function FinishLesson({ lesson }: { lesson: string }) {
  const t = useTranslate();
  const isFinished = useFinished().includes(lesson);
  const [isSaved, setSaved] = useState(true);
  return (
    <>
      <p role="status">{isFinished && <Tag>{t('learn.finished')}</Tag>}</p>
      <Button
        kind={isFinished ? 'plain' : 'main'}
        label={t(isFinished ? 'learn.again' : 'learn.finish')}
        onPress={() => {
          setSaved(saveFinished(lesson, !isFinished));
        }}
      />
      {!isSaved && <Message kind="problem">{t('tasks.notSaved')}</Message>}
    </>
  );
}
