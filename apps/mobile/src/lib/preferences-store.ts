import { parsePreferences, reportProblem, type Preferences } from '@repo/shared';
import type { TextStorage } from './chunked-storage';
import { storage } from './storage';

const KEY = 'preferences';

export interface PreferencesStore {
  /** `null` until they were read from the device. */
  get: () => Preferences | null;
  load: () => Promise<void>;
  /** Changes the screen at once, and then the device. */
  set: (changes: Partial<Preferences>) => void;
  subscribe: (listener: () => void) => () => void;
}

export function createPreferencesStore(device: TextStorage): PreferencesStore {
  let current: Preferences | null = null;
  const listeners = new Set<() => void>();
  const show = (next: Preferences) => {
    current = next;
    for (const listener of listeners) listener();
  };

  return {
    get: () => current,
    load: async () => {
      const stored = await device.getItem(KEY).catch((error: unknown) => {
        reportProblem('Reading the preferences failed', error);
        return null;
      });
      if (current === null) show(parsePreferences(stored));
    },
    set: (changes) => {
      const next = { ...(current ?? parsePreferences(null)), ...changes };
      // Saved before it is shown, because a new direction starts the app again.
      device.setItem(KEY, JSON.stringify(next)).catch((error: unknown) => {
        reportProblem('Saving the preferences failed', error);
      });
      show(next);
    },
    subscribe: (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}

export const preferences = createPreferencesStore(storage);
