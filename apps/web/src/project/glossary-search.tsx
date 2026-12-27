'use client';

import type { Project } from '@repo/shared/project';
import { Button, EmptyState, Field } from '@repo/ui';
import { useState } from 'react';
import { useTranslate } from '@/language';
import { LessonLink } from './lesson-progress';

export function GlossarySearch({ words }: { words: Project['glossary'] }) {
  const t = useTranslate();
  const [search, setSearch] = useState('');
  const wanted = search.trim().toLowerCase();
  const has = (text: string) => text.toLowerCase().includes(wanted);
  // A word whose name fits comes before one that is only explained with it.
  const byName = words.filter(({ term }) => has(term));
  const found = [...byName, ...words.filter((word) => !byName.includes(word) && has(word.meaning))];
  return (
    <>
      <Field label={t('learn.search')} onChangeText={setSearch} value={search} />
      <p className="quiet" role="status">
        {t('dashboard.found', { total: found.length })}
      </p>
      {found.length === 0 && (
        <EmptyState text={t('learn.searchEmpty')}>
          <Button
            label={t('learn.clear')}
            onPress={() => {
              setSearch('');
            }}
          />
        </EmptyState>
      )}
      <ul className="lines">
        {found.map(({ term, meaning, lesson, lessonTitle }) => (
          <li key={term}>
            <div dir="rtl" lang="he">
              <strong>
                <bdi>{term}</bdi>
              </strong>
              <p>{meaning}</p>
            </div>
            {t('learn.lessonOf')} <LessonLink lesson={{ slug: lesson, title: lessonTitle }} />
          </li>
        ))}
      </ul>
    </>
  );
}
