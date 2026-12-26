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
