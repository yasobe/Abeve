import * as SecureStore from 'expo-secure-store';
import { createChunkedStorage, inOrder, type TextStorage } from './chunked-storage';

// Never copied to another phone, not even in a backup.
export const secureStoreOptions: SecureStore.SecureStoreOptions = {
  keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY,
};

export const secureStorage = createChunkedStorage({
  getItemAsync: (key) => SecureStore.getItemAsync(key, secureStoreOptions),
  setItemAsync: (key, value) => SecureStore.setItemAsync(key, value, secureStoreOptions),
  deleteItemAsync: (key) => SecureStore.deleteItemAsync(key, secureStoreOptions),
});

/** Preferences and drafts. A draft is private, so it is kept like the session. */
export const storage: TextStorage = inOrder(secureStorage);

/** Nothing to do on a phone: it has one owner, and a draft is locked in it like the session. */
export const forgetDraftsOfGuests = (): void => undefined;
