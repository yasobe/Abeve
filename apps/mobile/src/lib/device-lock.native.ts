import { unlockResultOf } from '@repo/shared';
import * as LocalAuthentication from 'expo-local-authentication';
import * as ScreenCapture from 'expo-screen-capture';
import { AppState, Platform as Phone } from 'react-native';
import type { DeviceLock } from './device-lock.types';

const CAPTURE_KEY = 'app-lock';
/** Out of 1: nothing can be read through it. */
const BLUR = 1;

export const deviceLock: DeviceLock | null = {
  canRecognise: () => LocalAuthentication.isEnrolledAsync(),
  ask: async ({ reason, cancel }) =>
    unlockResultOf(
      await LocalAuthentication.authenticateAsync({
        promptMessage: reason,
        cancelLabel: cancel,
        disableDeviceFallback: false,
      }),
    ),
  hideFromAppList: async (isHidden) => {
    if (Phone.OS === 'ios') {
      await (isHidden
        ? ScreenCapture.enableAppSwitcherProtectionAsync(BLUR)
        : ScreenCapture.disableAppSwitcherProtectionAsync());
      return;
    }
    // Android has one switch for the list of apps and for screenshots.
    await (isHidden
      ? ScreenCapture.preventScreenCaptureAsync(CAPTURE_KEY)
      : ScreenCapture.allowScreenCaptureAsync(CAPTURE_KEY));
  },
  onAwayChange: (run) => {
    // iOS is also "inactive" under its own windows, such as the one that asks for the face.
    if (AppState.currentState === 'background') run(true);
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'background') run(true);
      if (state === 'active') run(false);
    });
    return () => {
      subscription.remove();
    };
  },
};
