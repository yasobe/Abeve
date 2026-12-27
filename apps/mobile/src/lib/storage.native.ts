import { sessionKeyOf } from '@repo/shared';
import { File, Paths } from 'expo-file-system';
import * as SecureStore from 'expo-secure-store';
import { createChunkedStorage, inOrder, KEPT_DATA, type TextStorage } from './chunked-storage';
import { forgetEarlierInstall } from './earlier-install';
import { config } from './env';

// Never copied to another phone, not even in a backup.
export const secureStoreOptions: SecureStore.SecureStoreOptions = {
  keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY,
};

const secureStorage = createChunkedStorage({
  getItemAsync: (key) => SecureStore.getItemAsync(key, secureStoreOptions),
  setItemAsync: (key, value) => SecureStore.setItemAsync(key, value, secureStoreOptions),
  deleteItemAsync: (key) => SecureStore.deleteItemAsync(key, secureStoreOptions),
});

const installMark = new File(Paths.document, 'installed');

/**
 * The session, preferences and drafts. One queue for all, so a sign-out never deletes a value while it
 * is being written, which could leave a part behind.
 */
export const storage: TextStorage = inOrder(
  secureStorage,
  forgetEarlierInstall(
    {
      exists: () => installMark.exists,
      create: () => {
        installMark.create();
      },
    },
    secureStorage,
    [KEPT_DATA, ...(config.supabase === null ? [] : [sessionKeyOf(config.supabase.url)])],
  ),
);

/** Nothing to do on a phone: it has one owner, and a draft is locked in it like the session. */
export const forgetDraftsOfGuests = (): void => undefined;
