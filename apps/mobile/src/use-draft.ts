import { reportProblem } from '@repo/shared';
import { useCallback, useEffect, useState } from 'react';
import { ITEM_DRAFTS, type TextStorage } from './lib/chunked-storage';

const report = (error: unknown) => {
  reportProblem('Keeping what was typed failed', error);
};

/** Every device key that holds a draft of one person. Signing out removes it. */
export const itemDraftKey = (userId: string) => `${ITEM_DRAFTS}${userId}`;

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
  /** Removes what is kept, or only when it is still the draft that `isIt` looks for. */
  const forget = useCallback(
    async (isIt: (kept: Draft) => boolean = () => true) => {
      try {
        if (isIt(read(await storage.getItem(key)))) await storage.removeItem(key);
      } catch (error) {
        report(error);
      }
    },
    [storage, key, read],
  );

  return { draft, change, forget };
}
