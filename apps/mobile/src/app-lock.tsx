import {
  appLockKey,
  reportProblem,
  shouldLock,
  type AuthService,
  type PlainMessageKey,
  type UnlockResult,
} from '@repo/shared';
import {
  AppText,
  Button,
  CoveredProvider,
  Line,
  Loading,
  Message,
  spacing,
  useCovered,
  useTheme,
} from '@repo/ui/native';
import {
  createContext,
  use,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { BackHandler, Keyboard, ScrollView, StyleSheet, View } from 'react-native';
import type { TextStorage } from './lib/chunked-storage';
import type { DeviceLock } from './lib/device-lock.types';
import { useTranslate } from './preferences';
import { useAction } from './use-action';
import { itemDraftKey } from './use-draft';

interface AppLock {
  isOn: boolean;
  /** Both ask who the person is, and change nothing unless the answer is `unlocked`. */
  turnOn: () => Promise<UnlockResult>;
  turnOff: () => Promise<UnlockResult>;
  /** For a person who leaves this phone on purpose. */
  forget: () => Promise<void>;
}

const AppLockContext = createContext<AppLock | null>(null);
/** `null` for a guest, and where there is no lock. */
export const useAppLock = () => use(AppLockContext);

/**
 * Waits until the person sees the screen. For something of the phone that opens above the app after
 * a wait, such as sharing a file: by then the app may be locked, and the lock cannot cover it.
 */
export function useWhenShown() {
  const isCovered = useCovered();
  const isCoveredNow = useRef(isCovered);
  const waiting = useRef<(() => void)[]>([]);
  useLayoutEffect(() => {
    isCoveredNow.current = isCovered;
    if (isCovered) return;
    for (const go of waiting.current.splice(0)) go();
  }, [isCovered]);
  return useCallback(
    () =>
      new Promise<void>((resolve) => {
        if (isCoveredNow.current) waiting.current.push(resolve);
        else resolve();
      }),
    [],
  );
}

interface State {
  /** The answers below belong to this person only. */
  userId: string | null;
  status: 'reading' | 'off' | 'open' | 'locked';
}
const NOBODY: State = { userId: null, status: 'reading' };

interface AppLockProviderProps {
  /** `null` where there is no lock. */
  device: DeviceLock | null;
  auth: Pick<AuthService, 'signOut'>;
  storage: TextStorage;
  userId: string | null;
  children: ReactNode;
}

/**
 * Covers the app until the phone recognises the person. It protects what is on the display and
 * nothing else: the server decides by itself who gets which data, with a lock or without one.
 */
export function AppLockProvider({ device, auth, storage, userId, children }: AppLockProviderProps) {
  const t = useTranslate();
  const [state, setState] = useState<State>(NOBODY);
  const [isAway, setIsAway] = useState(false);
  const [isAsking, setIsAsking] = useState(false);
  const [lastResult, setLastResult] = useState<UnlockResult | null>(null);
  const leftAt = useRef<number | null>(null);
  const asking = useRef(false);
  /** Android may open the passcode as another screen. Coming back from it must not ask again. */
  const leftWhileAsking = useRef(false);

  const isUsed = device !== null && userId !== null;
  // Someone else signed in: nothing is shown until their own choice is known.
  const status = state.userId === userId ? state.status : 'reading';
  const isOn = isUsed && (status === 'open' || status === 'locked');
  const isLocked = isUsed && status === 'locked';
  const isCovered = isUsed && (status === 'reading' || isLocked || (isOn && isAway));

  const change = useCallback((id: string, next: State['status']) => {
    // An answer may arrive after its person left.
    setState((now) => (now.userId === id ? { userId: id, status: next } : now));
  }, []);

  useEffect(() => {
    if (device === null || userId === null) return;
    let isCurrent = true;
    const start = (isLockOn: boolean) => {
      if (!isCurrent) return;
      setLastResult(null);
      setState({ userId, status: isLockOn ? 'locked' : 'off' });
    };
    storage.getItem(appLockKey(userId)).then(
      (saved) => {
        start(saved !== null);
      },
      (error: unknown) => {
        reportProblem('Reading the lock of the app failed', error);
        // Not known, so the safe answer.
        start(true);
      },
    );
    return () => {
      isCurrent = false;
      setState(NOBODY);
    };
  }, [device, storage, userId]);

  useEffect(
    () =>
      device?.onAwayChange((isNowAway) => {
        if (isNowAway) {
          leftAt.current ??= Date.now();
          leftWhileAsking.current = asking.current;
        } else {
          if (shouldLock(leftAt.current, Date.now())) {
            setState((now) => (now.status === 'open' ? { ...now, status: 'locked' } : now));
            setLastResult(null);
          }
          leftAt.current = null;
        }
        setIsAway(isNowAway);
      }),
    [device],
  );

  const ask = useCallback(
    async (reason: PlainMessageKey): Promise<UnlockResult> => {
      if (device === null || asking.current) return 'cancelled';
      asking.current = true;
      setIsAsking(true);
      try {
        const result = await device.ask({ reason: t(reason), cancel: t('action.cancel') });
        // Recognised right now, so the time away starts again. It does not end: the answer may
        // arrive after the person left.
        if (result === 'unlocked') {
          if (leftAt.current !== null) leftAt.current = Date.now();
          leftWhileAsking.current = false;
        }
        return result;
      } catch (error) {
        reportProblem('Asking the phone who the person is failed', error);
        return 'failed';
      } finally {
        asking.current = false;
        setIsAsking(false);
      }
    },
    [device, t],
  );

  const unlock = useCallback(async () => {
    if (userId === null) return;
    const result = await ask('lock.open');
    setLastResult(result);
    if (result === 'unlocked') change(userId, 'open');
  }, [ask, change, userId]);

  // Always the newest, so a new language does not ask again.
  const newestUnlock = useRef(unlock);
  useEffect(() => {
    newestUnlock.current = unlock;
  }, [unlock]);
  useEffect(() => {
    if (!isLocked || isAway) return;
    if (leftWhileAsking.current) leftWhileAsking.current = false;
    else void newestUnlock.current();
  }, [isLocked, isAway]);

  useEffect(() => {
    if (!isOn) return;
    const hide = (isHidden: boolean) => {
      device.hideFromAppList(isHidden).catch((error: unknown) => {
        reportProblem('Hiding the app in the list of apps failed', error);
      });
    };
    hide(true);
    return () => {
      hide(false);
    };
  }, [device, isOn]);

  useEffect(() => {
    if (!isLocked) return;
    Keyboard.dismiss();
    // The back button of Android must not move the screens that are under the lock.
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      BackHandler.exitApp();
      return true;
    });
    return () => {
      subscription.remove();
    };
  }, [isLocked]);

  const lock = useMemo<AppLock | null>(() => {
    if (device === null || userId === null) return null;
    const key = appLockKey(userId);
    return {
      isOn,
      turnOn: async () => {
        if (!(await device.canRecognise())) return 'unavailable';
        const result = await ask('settings.lockOn');
        if (result !== 'unlocked') return result;
        await storage.setItem(key, 'on');
        change(userId, 'open');
        return result;
      },
      turnOff: async () => {
        const result = await ask('settings.lockOff');
        if (result !== 'unlocked') return result;
        await storage.removeItem(key);
        change(userId, 'off');
        return result;
      },
      forget: () => storage.removeItem(key),
    };
  }, [ask, change, device, isOn, storage, userId]);

  return (
    <AppLockContext value={lock}>
      <CoveredProvider value={isCovered}>
        {/* The screens stay, so the person returns to the same place. Nobody sees or hears them. */}
        <View aria-hidden={isCovered} style={isCovered ? styles.hidden : styles.app}>
          {children}
        </View>
      </CoveredProvider>
      {isCovered && !isLocked && (
        <View style={styles.app}>
          {status === 'reading' && <Loading label={t('status.loading')} />}
        </View>
      )}
      {isLocked && (
        <LockedScreen
          isAsking={isAsking}
          onSignOut={async () => {
            await auth.signOut();
            // The next person on this phone must not see what this one typed.
            await storage.removeItem(itemDraftKey(userId));
            await storage.removeItem(appLockKey(userId));
          }}
          onUnlock={() => void unlock()}
          result={lastResult}
        />
      )}
    </AppLockContext>
  );
}

interface LockedScreenProps {
  isAsking: boolean;
  result: UnlockResult | null;
  onUnlock: () => void;
  onSignOut: () => Promise<void>;
}

/** Says nothing about the person or about what is under it. */
function LockedScreen({ isAsking, result, onUnlock, onSignOut }: LockedScreenProps) {
  const t = useTranslate();
  const { colors } = useTheme();
  const { isBusy, problem, run } = useAction();
  return (
    <ScrollView contentContainerStyle={styles.locked} style={{ backgroundColor: colors.content }}>
      <AppText kind="title">{t('lock.title')}</AppText>
      <AppText>{t('lock.text')}</AppText>
      {result !== null && result !== 'unlocked' && !isAsking && (
        <Message kind="problem">{t(`lock.${result}`)}</Message>
      )}
      <Button disabled={isAsking || isBusy} kind="main" label={t('lock.open')} onPress={onUnlock} />
      <Line />
      <AppText color="textMuted" kind="small">
        {t('lock.signOutText')}
      </AppText>
      {problem !== null && <Message kind="problem">{t(problem)}</Message>}
      <Button
        disabled={isAsking || isBusy}
        kind="quiet"
        label={t('action.signOut')}
        onPress={() => void run(onSignOut)}
      />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  app: { flex: 1 },
  hidden: { display: 'none' },
  locked: { gap: spacing.medium, padding: spacing.page, paddingTop: spacing.large },
});
