import { Blocks, Hebrew, Words } from '@/project/blocks';
import { project } from '@/project/content';
import { Frame, SourceLine } from '@/project/frame';
import { LessonLink } from '@/project/lesson-progress';
import { adminTitle, requireAdmin } from '@/server/admin';
import { getTranslate } from '@/server/locale';

export const dynamic = 'force-dynamic';
export const generateMetadata = () => adminTitle('learn.mapTitle');

export default async function MapPage() {
  await requireAdmin();
  const t = await getTranslate();
  const { layers, path, pathNote, sources } = project;
  return (
    <Frame area="learn" path="/learn/map" title="learn.mapTitle">
      <p>{t('learn.mapHint')}</p>
      {layers.map((layer) => (
        <section className="layer" key={layer.name}>
          <h2>
            <Hebrew inline>{layer.name}</Hebrew>
          </h2>
          <ul className="lines">
            {layer.parts.map(({ name, what, lesson }) => (
              <li key={name}>
                <LessonLink lesson={{ slug: lesson, title: name }} />
                <Hebrew>
                  <p>
                    <Words of={what} />
                  </p>
                </Hebrew>
              </li>
            ))}
          </ul>
        </section>
      ))}
      <SourceLine of={sources.map} />

      <h2>{t('learn.path')}</h2>
      <ol className="lines numbered">
        {path.map(({ name, what, who, lesson }) => (
          <li key={name}>
            <LessonLink lesson={{ slug: lesson, title: name }} />
            <Hebrew>
              <p>
                <Words of={what} />
              </p>
            </Hebrew>
            <p className="quiet">
              {t('learn.who')}{' '}
              <Hebrew inline>
                <Words of={who} />
              </Hebrew>
            </p>
          </li>
        ))}
      </ol>
      <Hebrew>
        <Blocks of={pathNote} />
      </Hebrew>
      <SourceLine of={sources.path} />
    </Frame>
  );
}
