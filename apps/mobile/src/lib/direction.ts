import type { TextStorage } from './chunked-storage';

interface AlignDirectionOptions {
  direction: 'rtl' | 'ltr';
  /** What the app started with. */
  current: 'rtl' | 'ltr';
  storage: TextStorage;
  set: (isRtl: boolean) => void;
  reload: () => Promise<void>;
}

const TRIED_KEY = 'direction-tried';

/**
 * Starts the app again when the language needs the other direction. Only once: if the phone did not
 * accept the change, the app keeps working, and the screens still use the direction of the language.
 */
export async function alignDirection({
  direction,
  current,
  storage,
  set,
  reload,
}: AlignDirectionOptions): Promise<void> {
  if (direction === current) {
    await storage.removeItem(TRIED_KEY);
    return;
  }
  if ((await storage.getItem(TRIED_KEY)) === direction) return;
  // The storage works in order, so the chosen language is already saved when this ends.
  await storage.setItem(TRIED_KEY, direction);
  set(direction === 'rtl');
  await reload();
}
