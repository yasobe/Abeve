import { setUsageConsent, type UserSettings, type UserSettingsRepository } from '@repo/shared';

export interface UsageConsent {
  /** Asks the account what the person decided, maybe on another device. */
  read: () => Promise<void>;
  /** Saves a decision. Taking it back works at once, also when saving fails. */
  change: (isAgreed: boolean) => Promise<UserSettings>;
  /** Nobody is signed in any more. */
  stop: () => void;
}

/** Whether the person who is signed in agreed that we measure how they use the app. */
export function createUsageConsent(
  settings: UserSettingsRepository,
  apply: (isAgreed: boolean) => void = setUsageConsent,
): UsageConsent {
  // An answer that was asked for before a newer decision must not undo it.
  let version = 0;
  // A "no" that did not reach the account. It is saved later, and the old "yes" there is ignored.
  let isRefusalUnsaved = false;
  return {
    read: async () => {
      const asked = ++version;
      const { usageConsent } = await (isRefusalUnsaved
        ? settings.update({ usageConsent: false })
        : settings.get());
      if (asked !== version) return;
      isRefusalUnsaved = false;
      apply(usageConsent);
    },
    change: async (isAgreed) => {
      const asked = ++version;
      isRefusalUnsaved = !isAgreed;
      if (!isAgreed) apply(false);
      const saved = await settings.update({ usageConsent: isAgreed });
      if (asked === version) {
        isRefusalUnsaved = false;
        apply(saved.usageConsent);
      }
      return saved;
    },
    stop: () => {
      version++;
      isRefusalUnsaved = false;
      apply(false);
    },
  };
}
