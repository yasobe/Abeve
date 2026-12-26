import { gateFor, OPEN, reportProblem, type AppStatus } from '@repo/shared';
import { AppText, Button } from '@repo/ui/native';
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { useConnection } from './connection';
import { Page } from './page';
import { useTranslate } from './preferences';

/** How long until an open app hears about a repair, and until a closed one hears that it is over. */
const CHECK_WHEN_OPEN_MS = 5 * 60_000;
const CHECK_WHEN_CLOSED_MS = 60_000;

interface AppGateProps {
  loadStatus: () => Promise<AppStatus>;
  version: string;
  onAppActive: (run: (isActive: boolean) => void) => () => void;
  /** `null` when there is no address to send the person to. */
  updaterFor: (urls: AppStatus['storeUrls']) => (() => Promise<void>) | null;
  children: ReactNode;
}

/**
 * Closes an app that is too old, or while the service is being repaired. It is a message and not a
 * protection: the server refuses by itself what must not happen. The app opens without waiting for it.
 */
export function AppGate({ loadStatus, version, onAppActive, updaterFor, children }: AppGateProps) {
  const t = useTranslate();
  const { isOnline, reconnects } = useConnection();
  const [status, setStatus] = useState<AppStatus>(OPEN);
  const [isChecking, setIsChecking] = useState(false);
  const [isStoreBroken, setIsStoreBroken] = useState(false);
  const gate = gateFor(status, version);
  const asked = useRef(0);

  const check = useCallback(() => {
    const mine = ++asked.current;
    return loadStatus().then(
      (next) => {
        // An older question may be answered last.
        if (mine === asked.current) setStatus(next);
      },
      (error: unknown) => {
        // What was known stays. Without internet there is nothing to report.
        if (isOnline) reportProblem('Reading the status of the app failed', error);
      },
    );
  }, [loadStatus, isOnline]);

  useEffect(() => {
    void check();
    return onAppActive((isActive) => {
      if (isActive) void check();
    });
  }, [check, onAppActive, reconnects]);

  useEffect(() => {
    const wait = gate === 'open' ? CHECK_WHEN_OPEN_MS : CHECK_WHEN_CLOSED_MS;
    const timer = setInterval(() => void check(), wait);
    return () => {
      clearInterval(timer);
    };
  }, [check, gate]);

  if (gate === 'open') return children;
  const update = gate === 'update' ? updaterFor(status.storeUrls) : null;
  return (
    <Page title={t(`gate.${gate}.title`)}>
      <AppText>{t(`gate.${gate}.text`)}</AppText>
      {gate === 'update' && (update === null || isStoreBroken) && (
        <AppText>{t('gate.update.search')}</AppText>
      )}
      {update !== null && (
        <Button
          kind="main"
          label={t('gate.update.button')}
          onPress={() => {
            update().catch((error: unknown) => {
              setIsStoreBroken(true);
              reportProblem('Opening the store failed', error);
            });
          }}
        />
      )}
      <Button
        disabled={isChecking}
        label={t('action.retry')}
        onPress={() => {
          setIsChecking(true);
          void check().finally(() => {
            setIsChecking(false);
          });
        }}
      />
    </Page>
  );
}
