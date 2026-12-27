import { notFound } from 'next/navigation';
import { Blocks, Hebrew, Words } from '@/project/blocks';
import { project } from '@/project/content';
import { Frame, SourceLine } from '@/project/frame';
import { FinishLesson, LessonLink } from '@/project/lesson-progress';
import { adminTitle, requireAdmin } from '@/server/admin';
import { getTranslate } from '@/server/locale';

interface Props {
  params: Promise<{ lesson: string }>;
}
const placeOf = async (params: Props['params']) => {
  const { lesson } = await params;
  return project.lessons.findIndex(({ slug }) => slug === lesson);
};

export const dynamic = 'force-dynamic';
export const generateMetadata = async ({ params }: Props) =>
  adminTitle({ text: project.lessons[await placeOf(params)]?.title });

export default async function LessonPage({ params }: Props) {
  await requireAdmin();
  const place = await placeOf(params);
  const lesson = project.lessons[place];
  if (!lesson) notFound();
  const next = project.lessons[place + 1];

  const t = await getTranslate();
  const { slug, title, goal, sections, questions, source } = lesson;
  return (
    <Frame area="learn" title={{ hebrew: title }}>
      <Hebrew>
        {goal && (
          <p>
            <strong>{t('learn.goal')}</strong> <Words of={goal} />
          </p>
        )}
        {sections.map((section) => (
          <section key={section.title}>
            <h2>{section.title}</h2>
            <Blocks of={section.blocks} />
          </section>
        ))}
      </Hebrew>
      <section>
        <h2>{t('learn.questions')}</h2>
        <p className="quiet">{t('learn.questionsHint')}</p>
        <Hebrew>
          {questions.map(({ question, answer }, i) => (
            <details key={i}>
              <summary>
                <Words of={question} />
              </summary>
              <Blocks of={answer} />
            </details>
          ))}
        </Hebrew>
      </section>
      <FinishLesson key={slug} lesson={slug} />
      {next && (
        <p>
          {t('learn.next')} <LessonLink lesson={{ slug: next.slug, title: next.title }} />
        </p>
      )}
      <SourceLine of={source} />
    </Frame>
  );
}
