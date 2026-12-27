import { LOOKS } from '@repo/shared';
import { getLook } from '@/look';
import { DesignBoard, DesignSample } from '@/project/design-board';
import { Frame } from '@/project/frame';
import { adminTitle, requireAdmin } from '@/server/admin';
import { getTranslate } from '@/server/locale';

export const dynamic = 'force-dynamic';
export const generateMetadata = () => adminTitle('design.title');

export default async function DesignPage() {
  await requireAdmin();
  const [t, look] = [await getTranslate(), await getLook()];
  return (
    <Frame area="project" path="/project/design" title="design.title">
      <p>{t('design.about')}</p>
      <DesignBoard look={look} />
      <h2>{t('design.compare')}</h2>
      {LOOKS.flatMap((one) =>
        (['light', 'dark'] as const).map((theme) => (
          <section
            aria-label={t('look.sample', {
              name: t(`look.${one}`),
              theme: t(`settings.theme.${theme}`),
            })}
            className="sample"
            data-look={one}
            data-theme={theme}
            key={`${one}-${theme}`}
          >
            <DesignSample look={one} theme={theme} />
          </section>
        )),
      )}
    </Frame>
  );
}
