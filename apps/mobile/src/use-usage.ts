import { RETURN_PATHS, reportProblem, trackUsage } from '@repo/shared';
import { useEffect, useState } from 'react';
import { useConnection } from './connection';
import type { UsageConsent } from './lib/usage-consent';

/**
 * Counts which screens a signed-in person opens, only if they agreed. The decision is read again when
 * they come back to the app, because it may have changed on another device.
 */
export function useUsage(
  consent: UsageConsent,
  onAppActive: (run: (isActive: boolean) => void) => () => void,
  userId: string | null,
  path: string,
): void {
  const { reconnects } = useConnection();
  // The first screen opens before the decision is known, so it is counted after that.
  const [isKnown, setIsKnown] = useState(false);

  useEffect(() => {
    if (userId === null) return;
    return () => {
      setIsKnown(false);
      consent.stop();
    };
  }, [consent, userId]);

  useEffect(() => {
    if (userId === null) return;
    const read = () => {
      consent.read(userId).then(
        () => {
          setIsKnown(true);
        },
        (error: unknown) => {
          reportProblem('Reading the decision about usage failed', error);
        },
      );
    };
    read();
    return onAppActive((isActive) => {
      if (isActive) read();
    });
  }, [consent, onAppActive, userId, reconnects]);

  useEffect(() => {
    if (!isKnown) return;
    const screen = RETURN_PATHS.find((known) => known === path) ?? 'other';
    trackUsage({ name: 'screen_opened', screen });
  }, [isKnown, path]);
}
