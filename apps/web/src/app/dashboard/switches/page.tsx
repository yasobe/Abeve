import { formatTime, type Locale, type Translate } from '@repo/shared';
import { EmptyState } from '@repo/ui';
import { ConfirmAction } from '@/dashboard/confirm-action';
import { Frame } from '@/dashboard/frame';
import { SettingForm } from '@/dashboard/setting-form';
import { adminTitle, requireAdmin } from '@/server/admin';
import { getLocale, getTranslate } from '@/server/locale';
import { setSwitch } from '../actions';

export const generateMetadata = () => adminTitle('dashboard.switches');
export const dynamic = 'force-dynamic';

export default async function SwitchesPage() {
  const { admin } = await requireAdmin();
  const [switches, settings] = await Promise.all([admin.listSwitches(), admin.listSettings()]);
  const [t, locale] = [await getTranslate(), await getLocale()];

  return (
    <Frame title="dashboard.switches">
      <h2>{t('switches.title')}</h2>
      {switches.length === 0 && <EmptyState text={t('switches.empty')} />}
      <ul className="ui-list">
        {switches.map((one) => (
          <li className="row" key={one.key}>
            <About entry={one} locale={locale} t={t} />
            <strong>{t(one.enabled ? 'dashboard.on' : 'dashboard.off')}</strong>
            <ConfirmAction
              action={setSwitch.bind(null, {
                key: one.key,
                seenAt: one.updatedAt,
                enabled: !one.enabled,
              })}
              confirmLabel={t('switches.confirm')}
              label={t(one.enabled ? 'switches.turnOff' : 'switches.turnOn')}
              text={t('switches.confirmText', { key: one.key })}
            />
          </li>
        ))}
      </ul>
      <h2>{t('switches.settings')}</h2>
      {settings.length === 0 && <EmptyState text={t('switches.empty')} />}
      <ul className="ui-list">
        {settings.map((one) => (
          <li className="row" key={one.key}>
            <About entry={one} locale={locale} t={t} />
            <SettingForm setting={one} />
          </li>
        ))}
      </ul>
    </Frame>
  );
}

interface AboutProps {
  entry: { key: string; description: string | null; isPublic: boolean; updatedAt: string };
  locale: Locale;
  t: Translate;
}

/** The names and the descriptions come from the database, in English. */
function About({ entry, locale, t }: AboutProps) {
  return (
    <div>
      <h3>
        <bdi>{entry.key}</bdi>
      </h3>
      {entry.description !== null && (
        <p className="quiet">
          <bdi>{entry.description}</bdi>
        </p>
      )}
      <p className="quiet">
        {t('switches.updated', { date: formatTime(locale, entry.updatedAt) })}
      </p>
      {entry.isPublic && <p className="quiet">{t('switches.public')}</p>}
    </div>
  );
}
