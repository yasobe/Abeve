/** The part of expo-secure-store that is used here. */
export interface SecureStore {
  getItemAsync(key: string): Promise<string | null>;
  setItemAsync(key: string, value: string): Promise<void>;
  deleteItemAsync(key: string): Promise<void>;
}

/** Secure storage on a phone may refuse a value above 2048 bytes, and a session is often longer. */
const CHUNK_LENGTH = 1800;

/**
 * Splits a long value over several entries. The first one holds only their number. It is written
 * first and deleted last, so when the phone stops in the middle, the next delete still finds every part.
 * A value that misses a part is never read.
 */
export function createChunkedStorage(store: SecureStore) {
  const part = (key: string, index: number) => `${key}.${index}`;
  const countOf = async (key: string) => Number((await store.getItemAsync(key)) ?? 0);

  const removeItem = async (key: string) => {
    const count = await countOf(key);
    for (let i = 0; i < count; i++) await store.deleteItemAsync(part(key, i));
    await store.deleteItemAsync(key);
  };

  return {
    getItem: async (key: string): Promise<string | null> => {
      const count = await countOf(key);
      if (count === 0) return null;
      const chunks: string[] = [];
      for (let i = 0; i < count; i++) {
        const chunk = await store.getItemAsync(part(key, i));
        if (chunk === null) return null;
        chunks.push(chunk);
      }
      return decodeURIComponent(chunks.join(''));
    },
    setItem: async (key: string, value: string): Promise<void> => {
      await removeItem(key);
      // Only plain characters, so a chunk has as many bytes as characters.
      const encoded = encodeURIComponent(value);
      const count = Math.ceil(encoded.length / CHUNK_LENGTH);
      await store.setItemAsync(key, String(count));
      for (let i = 0; i < count; i++) {
        const chunk = encoded.slice(i * CHUNK_LENGTH, (i + 1) * CHUNK_LENGTH);
        await store.setItemAsync(part(key, i), chunk);
      }
    },
    removeItem,
  };
}

/** How the key of every draft of an item starts. After it comes the person. */
export const ITEM_DRAFTS = 'draft-item.';

/** One entry for the whole device: only the last person who signed in has kept data. */
export const KEPT_DATA = 'kept-data';

export interface TextStorage {
  getItem(key: string): Promise<string | null>;
  setItem(key: string, value: string): Promise<void>;
  removeItem(key: string): Promise<void>;
}

/**
 * One action at a time, in order. Someone who types fast causes many writes, and the last must win.
 * Everything waits for `first`, which never fails.
 */
export function inOrder(
  storage: TextStorage,
  first: Promise<void> = Promise.resolve(),
): TextStorage {
  let last: Promise<unknown> = first;
  const wait = <T>(action: () => Promise<T>): Promise<T> => {
    const next = last.then(action);
    // A write that failed is reported to whoever asked for it, and does not stop the next one.
    last = next.catch(() => undefined);
    return next;
  };
  return {
    getItem: (key) => wait(() => storage.getItem(key)),
    setItem: (key, value) => wait(() => storage.setItem(key, value)),
    removeItem: (key) => wait(() => storage.removeItem(key)),
  };
}
