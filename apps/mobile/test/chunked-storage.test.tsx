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
  expect(Object.fromEntries(store.entries)).toEqual({ session: '1', 'session.0': 'y' });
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

it.each([1, 2, 3])('leaves nothing behind when the phone stops after %i steps', async (steps) => {
  const value = 'x'.repeat(5000);
  const actions = [
    (storage: ReturnType<typeof createChunkedStorage>) => storage.setItem('session', value),
    (storage: ReturnType<typeof createChunkedStorage>) => storage.removeItem('session'),
  ];
  for (const [i, action] of actions.entries()) {
    const store = fakeStore();
    if (i === 1) await createChunkedStorage(store).setItem('session', value);
    let left = steps;
    const stopping =
      <Rest extends unknown[]>(step: (...rest: Rest) => Promise<void>) =>
      (...rest: Rest) =>
        left-- > 0 ? step(...rest) : Promise.reject(new Error('stopped'));
    const cut = createChunkedStorage({
      getItemAsync: store.getItemAsync,
      setItemAsync: stopping(store.setItemAsync),
      // The first delete of a write has nothing to delete, so it does not count.
      deleteItemAsync: i === 0 ? store.deleteItemAsync : stopping(store.deleteItemAsync),
    });
    await expect(action(cut)).rejects.toThrow('stopped');

    const again = createChunkedStorage(store);
    expect(await again.getItem('session')).toBeNull();
    await again.removeItem('session');
    expect(store.entries.size).toBe(0);
  }
});
