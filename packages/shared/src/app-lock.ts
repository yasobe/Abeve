/** How long a person may be away before the app asks who they are. */
export const LOCK_AFTER_MS = 30_000;

/** Each account on a phone chooses for itself. Any value that is kept here means that it is on. */
export const appLockKey = (userId: string) => `app-lock.${userId}`;

/** `leftAt` is `null` when the person did not leave since they were recognised. */
export function shouldLock(leftAt: number | null, now: number): boolean {
  if (leftAt === null) return false;
  const passed = now - leftAt;
  // Less than nothing passed: the clock of the phone was moved back.
  return passed < 0 || passed >= LOCK_AFTER_MS;
}

export type UnlockResult = 'unlocked' | 'cancelled' | 'failed' | 'unavailable';

const CANCELLED = ['user_cancel', 'app_cancel', 'system_cancel'];
const UNAVAILABLE = [
  'not_enrolled',
  'not_available',
  'passcode_not_set',
  'missing_usage_description',
];

/** What the phone answered. Everything that is not a clear success keeps the app locked. */
export function unlockResultOf(answer: { success: boolean; error?: string }): UnlockResult {
  if (answer.success) return 'unlocked';
  const error = answer.error ?? '';
  if (CANCELLED.includes(error)) return 'cancelled';
  return UNAVAILABLE.includes(error) ? 'unavailable' : 'failed';
}
