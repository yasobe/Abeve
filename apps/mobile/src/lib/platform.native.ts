import type { Platform } from '@repo/shared';
import { File, Paths } from 'expo-file-system';
import * as Linking from 'expo-linking';
import * as SecureStore from 'expo-secure-store';
import * as Sharing from 'expo-sharing';
import * as WebBrowser from 'expo-web-browser';
import { AppState } from 'react-native';
import { createChunkedStorage } from './chunked-storage';

// Never copied to another phone, not even in a backup.
const options: SecureStore.SecureStoreOptions = {
  keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY,
};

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
