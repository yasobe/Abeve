import type { DeviceLock } from './device-lock.types';
import { config } from './env';
import { onAppActive } from './platform';

/**
 * LOCAL SUBSTITUTE: a browser does not recognise people for us, so a question plays the phone.
 * OK is a person who was recognised. Only with sample data, to see and to test the screens.
 */
const substitute: DeviceLock = {
  canRecognise: () => Promise.resolve(true),
  ask: ({ reason }) =>
    Promise.resolve(
      window.confirm(`LOCAL SUBSTITUTE for the phone: ${reason}`) ? 'unlocked' : 'cancelled',
    ),
  hideFromAppList: () => Promise.resolve(),
  onAwayChange: (run) =>
    onAppActive((isActive) => {
      run(!isActive);
    }),
};

/** `null` in a real browser, where there is no lock. device-lock.native.ts is the phone. */
export const deviceLock: DeviceLock | null = config.supabase === null ? substitute : null;
