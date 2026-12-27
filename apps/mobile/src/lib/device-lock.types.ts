import type { UnlockResult } from '@repo/shared';

/** What the phone does for the lock of the app. */
export interface DeviceLock {
  /** Whether a face or a fingerprint is set up on this phone, and the app may use it. */
  canRecognise: () => Promise<boolean>;
  /** Asks the person to show who they are. After a face or a finger fails, the passcode works too. */
  ask: (texts: { reason: string; cancel: string }) => Promise<UnlockResult>;
  /** Hides the app from the list of open apps. */
  hideFromAppList: (isHidden: boolean) => Promise<void>;
  /** Reports now, and every time the person leaves the app or comes back. Returns a function that stops it. */
  onAwayChange: (run: (isAway: boolean) => void) => () => void;
}
