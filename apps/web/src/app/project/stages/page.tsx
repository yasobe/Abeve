import type { Stage } from '@repo/shared/project';
import Link from 'next/link';
import { Blocks, Hebrew, Words } from '@/project/blocks';
import { project } from '@/project/content';
import { Frame, SourceLine } from '@/project/frame';
import { SmartLink } from '@/project/smart-link';
import { StageTag } from '@/project/states';
import { adminTitle, requireAdmin } from '@/server/admin';
import { getTranslate } from '@/server/locale';

export const dynamic = 'force-dynamic';
export const generateMetadata = () => adminTitle('stages.title');

export default async function StagesPage() {
  await requireAdmin();
  const { stages, sources } = project;
  return (
    <Frame area="project" path="/project/stages" title="stages.title">
      <SourceLine of={sources.status} />
      <ol className="lines">
        {stages.map((stage) => (
          <StageRow key={stage.number} stage={stage} />
        ))}
      </ol>
    </Frame>
  );
}

async function StageRow({ stage }: { stage: Stage }) {
  const t = await getTranslate();
  const { number, name, state, note, goal, work, request } = stage;
  return (
    <li id={`stage-${number}`}>
      <h2>
        {number}. <Hebrew inline>{name}</Hebrew>
      </h2>
      <p>
        <StageTag state={state} />
      </p>
      <p className="quiet">{t('stages.goal')}</p>
      <Hebrew>
        <p>
          <Words of={goal} />
        </p>
        {note && (
          <p className="quiet">
            <Words of={note} />
          </p>
        )}
      </Hebrew>
      {/* The goal comes from this document too, so its source is not hidden with the details. */}
      {work && <SourceLine of={work.source} />}
      {work ? (
        <details>
          <summary>{t('stages.details')}</summary>
          <h3>{t('stages.whatBuilt')}</h3>
          <Hebrew>
            <Blocks of={work.built} />
          </Hebrew>
          <h3>{t('stages.checked')}</h3>
          <Hebrew>
            <Blocks of={work.checked} />
          </Hebrew>
          <h3>{t('stages.unchecked')}</h3>
          <Hebrew>
            <Blocks of={work.unchecked} />
          </Hebrew>
        </details>
      ) : (
        <p className="quiet">{t('stages.notStarted')}</p>
      )}
      {work && (
        <p>
          <Link href={`/learn/${work.lesson}`} prefetch={false}>
            {t('stages.lesson')}
          </Link>
        </p>
      )}
      {work && (
        <p>
          {request ? (
            <SmartLink href={request.url}>
              <Hebrew inline>{request.label}</Hebrew>
            </SmartLink>
          ) : (
            t('stages.noRequest')
          )}
        </p>
      )}
    </li>
  );
}
