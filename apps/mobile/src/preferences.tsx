import {
  createTranslate,
  DEFAULT_LOCALE,
  DEFAULT_LOOK,
  directionOf,
  type Locale,
  type Preferences,
  type ThemeChoice,
  type Translate,
} from '@repo/shared';
import { looks, ThemeProvider } from '@repo/ui/native';
import {
  createContext,
  use,
  useEffect,
  useMemo,
  useSyncExternalStore,
  type ReactNode,
} from 'react';
import { ActivityIndicator, useColorScheme } from 'react-native';
import { useLookFonts } from './lib/look-fonts';
import type { PreferencesStore } from './lib/preferences-store';

interface PreferencesValue {
  preferences: Preferences;
  /** The language on the screen now. */
  locale: Locale;
  t: Translate;
  set: PreferencesStore['set'];
}

const PreferencesContext = createContext<PreferencesValue | null>(null);

export function usePreferences(): PreferencesValue {
  const value = use(PreferencesContext);
  if (value === null) throw new Error('This screen needs a PreferencesProvider above it');
  return value;
}

/** Every text on a screen goes through this: `t('settings.title')`. */
export const useTranslate = () => usePreferences().t;

interface PreferencesProviderProps {
  store: PreferencesStore;
  applyLocale: (locale: Locale) => void;
  applyTheme: (choice: ThemeChoice, background: string) => void;
  children: ReactNode;
}

/** The language and the colors of the app. Nothing is drawn before they are known. */
export function PreferencesProvider({
  store,
  applyLocale,
  applyTheme,
  children,
}: PreferencesProviderProps) {
  const preferences = useSyncExternalStore(store.subscribe, store.get, () => null);
  const systemScheme = useColorScheme();

  useEffect(() => {
    void store.load();
  }, [store]);

  const isReady = preferences !== null;
  const shown = useLookFonts(preferences?.look ?? null);
  const look = shown?.look ?? DEFAULT_LOOK;
  const locale = preferences?.locale ?? preferences?.accountLocale ?? DEFAULT_LOCALE;
  const choice = preferences?.theme ?? 'system';
  const system = systemScheme === 'dark' ? 'dark' : 'light';
  const scheme = choice === 'system' ? system : choice;

  useEffect(() => {
    if (isReady) applyLocale(locale);
  }, [isReady, locale, applyLocale]);
  useEffect(() => {
    if (isReady) applyTheme(choice, looks[look].colors[scheme].background);
  }, [isReady, choice, look, scheme, applyTheme]);

  const t = useMemo(() => createTranslate(locale), [locale]);
  const { set } = store;
  const value = useMemo(
    () => preferences && { preferences, locale, t, set },
    [preferences, locale, t, set],
  );
  if (value === null || shown === null)
    return <ActivityIndicator accessibilityLabel={t('status.loading')} />;
  return (
    <PreferencesContext value={value}>
      <ThemeProvider
        direction={directionOf(locale)}
        hasFonts={shown.hasFonts}
        look={look}
        scheme={scheme}
      >
        {children}
      </ThemeProvider>
    </PreferencesContext>
  );
}
