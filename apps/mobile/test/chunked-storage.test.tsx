import { createChunkedStorage } from '@/lib/chunked-storage';

function fakeStore() {
  const entries = new Map<string, string>();
  return {
    entries,
    getItemAsync: (key: string) => Promise.resolve(entries.get(key) ?? null),
    setItemAsync: (key: string, value: string) => {
      // The real one refuses other keys, and may refuse longer values.
      if (!/^[\w.-]+$/.test(key)) return Promise.reject(new Error('bad key'));
      if (new TextEncoder().encode(value).length > 2048)
        return Promise.reject(new Error('too long'));
      entries.set(key, value);
      return Promise.resolve();
    },
    deleteItemAsync: (key: string) => {
      entries.delete(key);
      return Promise.resolve();
    },
  };
}

it.each(['x', 'שלום 😀'.repeat(2000), 'x'.repeat(5000)])(
  'returns what was stored',
  async (value) => {
    const storage = createChunkedStorage(fakeStore());
    await storage.setItem('session', value);
    expect(await storage.getItem('session')).toBe(value);
  },
);

it('leaves nothing behind after a shorter value or a sign-out', async () => {
  const store = fakeStore();
  const storage = createChunkedStorage(store);
  await storage.setItem('session', 'x'.repeat(5000));
  await storage.setItem('session', 'y');
  expect([...store.entries.values()]).toEqual(['y', '1']);
  await storage.removeItem('session');
  expect(store.entries.size).toBe(0);
  expect(await storage.getItem('session')).toBeNull();
});

it('does not return half a value', async () => {
  const store = fakeStore();
  const storage = createChunkedStorage(store);
  await storage.setItem('session', 'x'.repeat(5000));
  store.entries.delete('session.1');
  expect(await storage.getItem('session')).toBeNull();
});
