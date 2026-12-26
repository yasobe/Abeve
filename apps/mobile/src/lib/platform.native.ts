import type { Platform } from '@repo/shared';
import Constants from 'expo-constants';
import { randomUUID } from 'expo-crypto';
import { File, Paths } from 'expo-file-system';
import * as Linking from 'expo-linking';
import * as Notifications from 'expo-notifications';
import * as SecureStore from 'expo-secure-store';
import * as Sharing from 'expo-sharing';
import * as WebBrowser from 'expo-web-browser';
import { AppState, Platform as Phone } from 'react-native';
import { createChunkedStorage } from './chunked-storage';

// Never copied to another phone, not even in a backup.
const options: SecureStore.SecureStoreOptions = {
  keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY,
};

const INSTALLATION_KEY = 'installation-id';

export const platform: Platform = {
  returnsToPage: false,
  returnTo: Linking.createURL('sign-in'),
  sessionStorage: createChunkedStorage({
    getItemAsync: (key) => SecureStore.getItemAsync(key, options),
    setItemAsync: (key, value) => SecureStore.setItemAsync(key, value, options),
    deleteItemAsync: (key) => SecureStore.deleteItemAsync(key, options),
  }),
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
          name: 'כללי',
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
