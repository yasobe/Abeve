import {
  reportProblem,
  setUsageConsent,
  type UserSettings,
  type UserSettingsRepository,
} from '@repo/shared';
import type { TextStorage } from './chunked-storage';

export interface UsageConsent {
  /** Asks the account what the person decided, maybe on another device. */
  read: (userId: string) => Promise<void>;
  /** Saves a decision. Taking it back works at once, also when saving fails. */
  change: (userId: string, isAgreed: boolean) => Promise<UserSettings>;
  /** Nobody is signed in any more. */
  stop: () => void;
}

/**
 * A "no" that did not reach the account yet. It is on the device, so it holds also after the app was
 * closed without internet. The old "yes" of the account is ignored until the "no" is saved there.
 */
export const usageRefusalKey = (userId: string) => `usage-refused.${userId}`;

/** Whether the person who is signed in agreed that we measure how they use the app. */
export function createUsageConsent(
  settings: UserSettingsRepository,
  device: TextStorage,
  apply: (isAgreed: boolean) => void = setUsageConsent,
): UsageConsent {
  // An answer that was asked for before a newer decision must not undo it.
  let version = 0;
  return {
    read: async (userId) => {
      const asked = ++version;
      const key = usageRefusalKey(userId);
      // If the device cannot answer, this fails, and nothing is measured.
      const isRefused = (await device.getItem(key)) !== null;
      const { usageConsent } = await (isRefused
        ? settings.update({ usageConsent: false })
        : settings.get());
      if (asked !== version) return;
      if (isRefused) await device.removeItem(key);
      apply(usageConsent);
    },
    change: async (userId, isAgreed) => {
      const asked = ++version;
      const key = usageRefusalKey(userId);
      if (!isAgreed) {
        apply(false);
        await device.setItem(key, 'yes').catch((error: unknown) => {
          // The account may still be told, so go on.
          reportProblem('Keeping a refusal on the device failed', error);
        });
      }
      const saved = await settings.update({ usageConsent: isAgreed });
      if (asked === version) {
        await device.removeItem(key);
        apply(saved.usageConsent);
      }
      return saved;
    },
    stop: () => {
      version++;
      apply(false);
    },
  };
}
