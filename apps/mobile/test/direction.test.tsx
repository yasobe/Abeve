import { inOrder } from '@/lib/chunked-storage';
import { alignDirection } from '@/lib/direction';
import { createPreferencesStore } from '@/lib/preferences-store';
import { fakeStorage } from './support';

const start = (current: 'rtl' | 'ltr', direction: 'rtl' | 'ltr', storage = fakeStorage()) => {
  const set = jest.fn();
  const reload = jest.fn<Promise<void>, []>().mockResolvedValue();
  return {
    set,
    reload,
    storage,
    done: alignDirection({ current, direction, storage, set, reload }),
  };
};

it('starts the app again only when the direction is wrong', async () => {
  const same = start('rtl', 'rtl');
  await same.done;
  expect(same.reload).not.toHaveBeenCalled();
  const other = start('rtl', 'ltr');
  await other.done;
  expect(other.set).toHaveBeenCalledWith(false);
  expect(other.reload).toHaveBeenCalledTimes(1);
});

it('never starts again and again on a phone that refuses', async () => {
  const first = start('ltr', 'rtl');
  await first.done;
  const second = start('ltr', 'rtl', first.storage);
  await second.done;
  expect(second.reload).not.toHaveBeenCalled();
});

it('changes the direction back and forth', async () => {
  const { storage, done } = start('ltr', 'rtl');
  await done;
  await start('rtl', 'rtl', storage).done;
  const back = start('rtl', 'ltr', storage);
  await back.done;
  expect(back.reload).toHaveBeenCalledTimes(1);
});

it('saves the language before the app starts again', async () => {
  const device = fakeStorage();
  const slow = inOrder({
    ...device,
    setItem: async (key, value) => {
      await new Promise((resolve) => setTimeout(resolve, 5));
      await device.setItem(key, value);
    },
  });
  const store = createPreferencesStore(slow);
  await store.load();
  store.set({ locale: 'en' });
  await alignDirection({
    current: 'rtl',
    direction: 'ltr',
    storage: slow,
    set: jest.fn(),
    reload: () => {
      expect(device.entries.get('preferences')).toContain('"en"');
      return Promise.resolve();
    },
  });
  expect.assertions(1);
});

it('keeps the last of many quick changes, also after one that failed', async () => {
  const device = fakeStorage();
  let count = 0;
  const storage = inOrder({
    ...device,
    setItem: async (key, value) => {
      // The first is the slowest, and the second fails.
      count += 1;
      const turn = count;
      await new Promise((resolve) => setTimeout(resolve, 10 / turn));
      if (turn === 2) throw new Error('full');
      await device.setItem(key, value);
    },
  });
  const writes = await Promise.allSettled(['a', 'ab', 'abc'].map((v) => storage.setItem('k', v)));
  expect(writes.map(({ status }) => status)).toEqual(['fulfilled', 'rejected', 'fulfilled']);
  expect(await storage.getItem('k')).toBe('abc');
});
