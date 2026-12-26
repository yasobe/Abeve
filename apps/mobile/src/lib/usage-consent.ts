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
  return {
    read: async () => {
      const asked = ++version;
      const { usageConsent } = await settings.get();
      if (asked === version) apply(usageConsent);
    },
    change: async (isAgreed) => {
      const asked = ++version;
      if (!isAgreed) apply(false);
      const saved = await settings.update({ usageConsent: isAgreed });
      if (asked === version) apply(saved.usageConsent);
      return saved;
    },
    stop: () => {
      version++;
      apply(false);
    },
  };
}
