import { matchLocales, reportProblem, type UserSettingsRepository } from '@repo/shared';
import { useEffect } from 'react';
import { useConnection } from './connection';
import { usePreferences } from './preferences';

/**
 * Keeps the language of the app and the language of the mails the same. It runs again when the
 * language changes and when the internet comes back, so a failed attempt repairs itself.
 */
export function useAccountLocale(settings: UserSettingsRepository, userId: string | null): void {
  const { preferences, locale, set } = usePreferences();
  const chosen = preferences.locale;
  const { reconnects } = useConnection();

  useEffect(() => {
    if (userId === null) return;
    let isCurrent = true;
    const match = async () => {
      const account = await settings.get();
      if (!isCurrent) return;
      const next = matchLocales(chosen, account.locale);
      if (next.device !== locale) set({ accountLocale: next.device });
      if (next.account !== account.locale) await settings.update({ locale: next.account });
    };
    match().catch((error: unknown) => {
      reportProblem('Matching the language of the account failed', error);
    });
    return () => {
      isCurrent = false;
    };
  }, [settings, userId, chosen, locale, set, reconnects]);
}
