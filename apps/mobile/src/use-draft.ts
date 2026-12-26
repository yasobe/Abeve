import { useCallback, useEffect, useState } from 'react';
import type { TextStorage } from './lib/chunked-storage';

const report = (error: unknown) => {
  console.error('Keeping what was typed failed', error);
};

/** Every device key that holds a draft of one person. Signing out removes it. */
export const itemDraftKey = (userId: string) => `draft-item.${userId}`;

/**
 * Text that stays on the device while it is typed, so closing the app does not lose it.
 * `draft` is `null` until it was read.
 */
export function useDraft<Draft>(
  storage: TextStorage,
  key: string,
  read: (stored: string | null) => Draft,
) {
  const [draft, setDraft] = useState<Draft | null>(null);

  useEffect(() => {
    let isOpen = true;
    storage
      .getItem(key)
      .catch((error: unknown) => {
        report(error);
        return null;
      })
      .then((stored) => {
        if (isOpen) setDraft(read(stored));
      }, report);
    return () => {
      isOpen = false;
    };
  }, [storage, key, read]);

  const change = useCallback(
    (next: Draft) => {
      setDraft(next);
      storage.setItem(key, JSON.stringify(next)).catch(report);
    },
    [storage, key],
  );
  const forget = useCallback(() => storage.removeItem(key).catch(report), [storage, key]);

  return { draft, change, forget };
}
