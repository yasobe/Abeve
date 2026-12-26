import {
  createTranslate,
  DEFAULT_LOCALE,
  directionOf,
  reportProblem,
  type AppStatus,
  type Locale,
  type Platform,
  type ThemeChoice,
} from '@repo/shared';
import { reloadAppAsync } from 'expo';
import Constants from 'expo-constants';
import { randomUUID } from 'expo-crypto';
import { File, Paths } from 'expo-file-system';
import * as Linking from 'expo-linking';
import * as Notifications from 'expo-notifications';
import * as Network from 'expo-network';
import * as SecureStore from 'expo-secure-store';
import * as Sharing from 'expo-sharing';
import * as SystemUI from 'expo-system-ui';
import * as WebBrowser from 'expo-web-browser';
import { Appearance, AppState, I18nManager, Platform as Phone } from 'react-native';
import { alignDirection } from './direction';
import { preferences } from './preferences-store';
import { secureStorage, secureStoreOptions as options, storage } from './storage.native';

const INSTALLATION_KEY = 'installation-id';

export const platform: Platform = {
  returnsToPage: false,
  returnTo: Linking.createURL('sign-in'),
  sessionStorage: secureStorage,
  openSignInPage: async (url, returnTo) => {
    const result = await WebBrowser.openAuthSessionAsync(url, returnTo);
    return result.type === 'success' ? result.url : null;
  },
  push: {
    os: Phone.OS === 'ios' ? 'ios' : 'android',
    getAccess: async ({ ask }) => {
      // Exists only after the app is connected to an Expo account. See docs/HUMAN-TASKS.md.
      const eas = Constants.expoConfig?.extra?.['eas'] as { projectId?: string } | undefined;
      if (eas?.projectId === undefined) return { status: 'unavailable' };
      // Android shows nothing without a channel.
      if (Phone.OS === 'android') {
        await Notifications.setNotificationChannelAsync('default', {
          // Shown in the settings of the phone.
          name: createTranslate(preferences.get()?.locale ?? DEFAULT_LOCALE)(
            'settings.push.channel',
          ),
          importance: Notifications.AndroidImportance.DEFAULT,
        });
      }
      let { granted } = await Notifications.getPermissionsAsync();
      if (!granted && ask) ({ granted } = await Notifications.requestPermissionsAsync());
      if (!granted) return { status: 'blocked' };
      const { data } = await Notifications.getExpoPushTokenAsync({ projectId: eas.projectId });
      return { status: 'on', token: data };
    },
    getInstallationId: async () => {
      const saved = await SecureStore.getItemAsync(INSTALLATION_KEY, options);
      if (saved !== null) return saved;
      const created = randomUUID();
      await SecureStore.setItemAsync(INSTALLATION_KEY, created, options);
      return created;
    },
  },
};

/** Opens the share sheet of the phone. The copy that stays in the app is deleted right after. */
export async function saveTextFile(name: string, text: string): Promise<void> {
  const file = new File(Paths.cache, name);
  file.create({ overwrite: true });
  try {
    await file.write(text);
    await Sharing.shareAsync(file.uri, { mimeType: 'application/json' });
  } finally {
    file.delete();
  }
}

export function onAppActive(run: (isActive: boolean) => void): () => void {
  const subscription = AppState.addEventListener('change', (state) => {
    run(state === 'active');
  });
  return () => {
    subscription.remove();
  };
}

/** Reports the connection now, and every time it changes. Returns a function that stops it. */
export function onConnectionChange(run: (isOnline: boolean) => void): () => void {
  const report = ({ isConnected, isInternetReachable }: Network.NetworkState) => {
    // When the phone does not know, the app tries.
    run(isConnected !== false && isInternetReachable !== false);
  };
  const subscription = Network.addNetworkStateListener(report);
  Network.getNetworkStateAsync().then(report, (error: unknown) => {
    reportProblem('Reading the network state failed', error);
  });
  return () => {
    subscription.remove();
  };
}

/** The direction of a phone app is read once at startup, so changing it starts the app again. */
export function applyLocale(locale: Locale): void {
  alignDirection({
    direction: directionOf(locale),
    current: I18nManager.getConstants().isRTL ? 'rtl' : 'ltr',
    storage,
    set: (isRtl) => {
      // Both: an English app stays left to right on a Hebrew phone too.
      I18nManager.allowRTL(isRtl);
      I18nManager.forceRTL(isRtl);
    },
    reload: () => reloadAppAsync('The direction of the language changed'),
  }).catch((error: unknown) => {
    reportProblem('Changing the direction failed', error);
  });
}

/** Keyboards and windows of the phone follow the choice as well. */
export function applyTheme(choice: ThemeChoice, background: string): void {
  Appearance.setColorScheme(choice === 'system' ? 'auto' : choice);
  SystemUI.setBackgroundColorAsync(background).catch((error: unknown) => {
    reportProblem('Changing the background failed', error);
  });
}

/** Errors that no screen caught. Only JavaScript: a crash of the phone's own code is not seen here. */
export function onUncaughtError(run: (error: unknown) => void): void {
  const previous = ErrorUtils.getGlobalHandler();
  ErrorUtils.setGlobalHandler((error: unknown, isFatal) => {
    run(error);
    previous(error, isFatal);
  });
}

/** Not a version when it is missing, and then the app is never too old. */
export const appVersion = Constants.expoConfig?.version ?? '';

/** Opens the page of the app in the store of this phone. */
export function updaterFor(urls: AppStatus['storeUrls']): (() => Promise<void>) | null {
  const url = Phone.OS === 'ios' ? urls.ios : urls.android;
  if (url === '') return null;
  return async () => {
    await Linking.openURL(url);
  };
}
