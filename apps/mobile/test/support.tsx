import type { Preferences } from '@repo/shared';
import { render } from '@testing-library/react-native';
import { QueryClientProvider, type QueryClient } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { ConnectionProvider } from '@/connection';
import type { TextStorage } from '@/lib/chunked-storage';
import { createKeptData } from '@/lib/kept-data';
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
  {
    preferences = {},
    client = createKeptData(fakeStorage()).client,
  }: { preferences?: Partial<Preferences>; client?: QueryClient } = {},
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
  const around = (inside: ReactNode) => (
    <PreferencesProvider applyLocale={applyLocale} applyTheme={applyTheme} store={store}>
      <ConnectionProvider onConnectionChange={listen}>
        <QueryClientProvider client={client}>{inside}</QueryClientProvider>
      </ConnectionProvider>
    </PreferencesProvider>
  );
  const view = await render(around(screen));
  return {
    ...view,
    store,
    applyLocale,
    applyTheme,
    /** The same screen with other values, like when another person signs in. */
    showInstead: (next: ReactNode) => view.rerender(around(next)),
    setOnline: (isOnline: boolean) => {
      setOnline(isOnline);
    },
  };
}
