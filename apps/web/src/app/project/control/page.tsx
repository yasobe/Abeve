import { Blocks, Hebrew, Words } from '@/project/blocks';
import { project } from '@/project/content';
import { Frame, SourceLine } from '@/project/frame';
import { CheckTag, ServiceTag } from '@/project/states';
import { TaskLinks } from '@/project/task-links';
import { adminTitle, requireAdmin } from '@/server/admin';
import { getTranslate } from '@/server/locale';

export const dynamic = 'force-dynamic';
export const generateMetadata = () => adminTitle('control.title');

export default async function ControlPage() {
  await requireAdmin();
  const t = await getTranslate();
  const { sources, checks, services, environments, known, risks, unchecked } = project;
  return (
    <Frame area="project" path="/project/control" title="control.title">
      <section>
        <h2>{t('control.checks')}</h2>
        <ul className="lines">
          {checks.map(({ name, result, where }, i) => (
            <li key={i}>
              <Hebrew inline>
                <strong>
                  <Words of={name} />
                </strong>
              </Hebrew>{' '}
              <CheckTag result={result} />
              <Hebrew>
                <p>
                  <Words of={where} />
                </p>
              </Hebrew>
            </li>
          ))}
        </ul>
        <SourceLine of={sources.status} />
      </section>

      <section>
        <h2>{t('control.services')}</h2>
        <ul className="lines">
          {services.map(({ name, state, note, tasks }, i) => (
            <li key={i}>
              <Hebrew inline>
                <strong>
                  <Words of={name} />
                </strong>
              </Hebrew>{' '}
              <ServiceTag state={state} />
              <Hebrew>
                <p>
                  <Words of={note} />
                </p>
              </Hebrew>
              <TaskLinks numbers={tasks} />
            </li>
          ))}
        </ul>
        <SourceLine of={sources.map} />
      </section>

      <section>
        <h2>{t('control.environments')}</h2>
        <Hebrew>
          {environments.map(({ name, value, facts }) => (
            <section key={value}>
              <h3>{name}</h3>
              <dl className="facts">
                {facts.map((fact, i) => (
                  <div key={i}>
                    <dt>
                      <Words of={fact.name} />
                    </dt>
                    <dd>
                      <Words of={fact.value} />
                    </dd>
                  </div>
                ))}
              </dl>
            </section>
          ))}
        </Hebrew>
        <SourceLine of={sources.environments} />
      </section>

      <section>
        <h2>{t('control.known')}</h2>
        <Hebrew>
          <Blocks of={known} />
        </Hebrew>
        <SourceLine of={sources.status} />
      </section>

      <section>
        <h2>{t('control.risks')}</h2>
        <ul className="lines">
          {risks.map(({ what, level, plan }, i) => (
            <li key={i}>
              <Hebrew>
                <strong>
                  <Words of={what} />
                </strong>
              </Hebrew>
              <p>
                {t('control.level')}:{' '}
                <Hebrew inline>
                  <Words of={level} />
                </Hebrew>
              </p>
              <details>
                <summary>{t('control.plan')}</summary>
                <Hebrew>
                  <p>
                    <Words of={plan} />
                  </p>
                </Hebrew>
              </details>
            </li>
          ))}
        </ul>
        <h3>{t('control.notChecked')}</h3>
        <Hebrew>
          <Blocks of={unchecked} />
        </Hebrew>
        <SourceLine of={sources.risks} />
      </section>
    </Frame>
  );
}
