import type { PlainMessageKey } from '@repo/shared';
import { project } from '@/project/content';
import { Frame } from '@/project/frame';
import { FinishedTag, LessonLink, LessonProgress } from '@/project/lesson-progress';
import { adminTitle, requireAdmin } from '@/server/admin';
import { getTranslate } from '@/server/locale';

export const dynamic = 'force-dynamic';
export const generateMetadata = () => adminTitle('learn.title');

export default async function LearnPage() {
  await requireAdmin();
  const t = await getTranslate();
  const lessons = project.lessons.map(({ slug, title }) => ({ slug, title }));
  const ofStages = new Set(project.stages.map(({ work }) => work?.lesson));
  const groups: readonly (readonly [PlainMessageKey, typeof lessons])[] = [
    ['learn.systems', lessons.filter(({ slug }) => !ofStages.has(slug))],
    ['learn.stages', lessons.filter(({ slug }) => ofStages.has(slug))],
  ];
  return (
    <Frame area="learn" path="/learn" title="learn.title">
      <p>{t('learn.about')}</p>
      <LessonProgress lessons={lessons} />
      {groups.map(([name, some]) => (
        <section key={name}>
          <h2>{t(name)}</h2>
          <ol className="lines">
            {some.map((lesson) => (
              <li key={lesson.slug}>
                <LessonLink lesson={lesson} /> <FinishedTag lesson={lesson.slug} />
              </li>
            ))}
          </ol>
        </section>
      ))}
      <p className="quiet">{t('learn.local')}</p>
    </Frame>
  );
}
