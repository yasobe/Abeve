import { Blocks, Hebrew } from '@/project/blocks';
import { project } from '@/project/content';
import { Frame, SourceLine } from '@/project/frame';
import { adminTitle, requireAdmin } from '@/server/admin';
import { getTranslate } from '@/server/locale';

export const dynamic = 'force-dynamic';
export const generateMetadata = () => adminTitle('learn.practice');

export default async function PracticePage() {
  await requireAdmin();
  const t = await getTranslate();
  const { intro, script, questions } = project.practice;
  return (
    <Frame area="learn" path="/learn/practice" title="learn.practice">
      <Hebrew>
        <Blocks of={intro} />
      </Hebrew>
      <h2>{t('learn.script')}</h2>
      <Hebrew>
        {script.map(({ title, blocks }) => (
          <section key={title}>
            <h3>{title}</h3>
            <Blocks of={blocks} />
          </section>
        ))}
      </Hebrew>
      <h2>{t('learn.people')}</h2>
      <p className="quiet">{t('learn.questionsHint')}</p>
      <Hebrew>
        {questions.map(({ question, answer }) => (
          <details key={question}>
            <summary>{question}</summary>
            <Blocks of={answer} />
          </details>
        ))}
      </Hebrew>
      <SourceLine of={project.sources.practice} />
    </Frame>
  );
}
