import { inOrder, type TextStorage } from './chunked-storage';
import { removeGuestDrafts } from './guest-drafts';

/** Preferences and drafts, when the app runs in a browser. storage.native.ts is the phone. */
export const storage: TextStorage = inOrder({
  // A browser may refuse, for example in private mode. `async` turns that into a failed promise.
  getItem: async (key) => Promise.resolve(window.localStorage.getItem(key)),
  setItem: async (key, value) => {
    await Promise.resolve();
    window.localStorage.setItem(key, value);
  },
  removeItem: async (key) => {
    await Promise.resolve();
    window.localStorage.removeItem(key);
  },
});

/** Called when nobody is signed in. */
export const forgetDraftsOfGuests = (): void => {
  removeGuestDrafts(window.localStorage);
};
