/** The part of expo-secure-store that is used here. */
export interface SecureStore {
  getItemAsync(key: string): Promise<string | null>;
  setItemAsync(key: string, value: string): Promise<void>;
  deleteItemAsync(key: string): Promise<void>;
}

/** Secure storage on a phone may refuse a value above 2048 bytes, and a session is often longer. */
const CHUNK_LENGTH = 1800;

/**
 * Splits a long value over several entries. The first one holds only their number, and it is written
 * last, so a value that was cut in the middle is never read.
 */
export function createChunkedStorage(store: SecureStore) {
  const part = (key: string, index: number) => `${key}.${index}`;
  const countOf = async (key: string) => Number((await store.getItemAsync(key)) ?? 0);

  const removeItem = async (key: string) => {
    const count = await countOf(key);
    await store.deleteItemAsync(key);
    for (let i = 0; i < count; i++) await store.deleteItemAsync(part(key, i));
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
      for (let i = 0; i < count; i++) {
        const chunk = encoded.slice(i * CHUNK_LENGTH, (i + 1) * CHUNK_LENGTH);
        await store.setItemAsync(part(key, i), chunk);
      }
      await store.setItemAsync(key, String(count));
    },
    removeItem,
  };
}

/** How the key of every draft of an item starts. After it comes the person. */
export const ITEM_DRAFTS = 'draft-item.';

export interface TextStorage {
  getItem(key: string): Promise<string | null>;
  setItem(key: string, value: string): Promise<void>;
  removeItem(key: string): Promise<void>;
}

/** One action at a time, in order. Someone who types fast causes many writes, and the last must win. */
export function inOrder(storage: TextStorage): TextStorage {
  let last: Promise<unknown> = Promise.resolve();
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
