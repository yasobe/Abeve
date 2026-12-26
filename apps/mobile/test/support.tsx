import type { Preferences } from '@repo/shared';
import { render } from '@testing-library/react-native';
import type { ReactNode } from 'react';
import { ConnectionProvider } from '@/connection';
import type { TextStorage } from '@/lib/chunked-storage';
import { createPreferencesStore } from '@/lib/preferences-store';
import { PreferencesProvider } from '@/preferences';

/** A device that starts empty, or with these values. */
export function fakeStorage(values: Record<string, string> = {}) {
  const entries = new Map(Object.entries(values));
  const storage: TextStorage = {
    getItem: (key) => Promise.resolve(entries.get(key) ?? null),
    setItem: (key, value) => {
      entries.set(key, value);
      return Promise.resolve();
    },
    removeItem: (key) => {
      entries.delete(key);
      return Promise.resolve();
    },
  };
  return { ...storage, entries };
}

/** Everything the root layout puts around a screen. `setOnline` plays the internet. */
export async function renderScreen(
  screen: ReactNode,
  { preferences = {} }: { preferences?: Partial<Preferences> } = {},
) {
  const store = createPreferencesStore(
    fakeStorage({ preferences: JSON.stringify({ welcomeSeen: true, ...preferences }) }),
  );
  let setOnline: (isOnline: boolean) => void = () => undefined;
  const applyLocale = jest.fn();
  const applyTheme = jest.fn();
  // Stays the same between renders, like the one of the platform.
  const listen = (run: (isOnline: boolean) => void) => {
    setOnline = run;
    return () => undefined;
  };
  const view = await render(
    <PreferencesProvider applyLocale={applyLocale} applyTheme={applyTheme} store={store}>
      <ConnectionProvider onConnectionChange={listen}>{screen}</ConnectionProvider>
    </PreferencesProvider>,
  );
  return {
    ...view,
    store,
    applyLocale,
    applyTheme,
    setOnline: (isOnline: boolean) => {
      setOnline(isOnline);
    },
  };
}
