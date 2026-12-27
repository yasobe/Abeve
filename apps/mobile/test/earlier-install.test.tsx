import { inOrder, KEPT_DATA } from '@/lib/chunked-storage';
import { forgetEarlierInstall } from '@/lib/earlier-install';
import { fakeStorage } from './support';

const SESSION = 'sb-example-auth-token';
const KEYS = [KEPT_DATA, SESSION];
const used = () => fakeStorage({ [KEPT_DATA]: 'items', [SESSION]: 'session', preferences: 'dark' });
const fakeMark = (isThere: boolean) => {
  let there = isThere;
  return {
    exists: () => there,
    create: () => {
      there = true;
    },
  };
};

it('deletes the session and the kept data on the first start after an installation, and only then', async () => {
  const [storage, mark] = [used(), fakeMark(false)];
  await forgetEarlierInstall(mark, storage, KEYS);
  expect([...storage.entries.keys()]).toEqual(['preferences']);

  storage.entries.set(SESSION, 'a new session');
  await forgetEarlierInstall(mark, storage, KEYS);
  expect(storage.entries.get(SESSION)).toBe('a new session');
});

it('is done before anything is read', async () => {
  const device = used();
  const storage = inOrder(device, forgetEarlierInstall(fakeMark(false), device, KEYS));
  expect(await Promise.all(KEYS.map((key) => storage.getItem(key)))).toEqual([null, null]);
});

it('tries again at the next start when the phone could not delete', async () => {
  const report = jest.spyOn(console, 'error').mockImplementation(() => undefined);
  const [device, mark] = [used(), fakeMark(false)];
  const broken = {
    ...device,
    removeItem: (key: string) =>
      key === KEPT_DATA ? Promise.reject(new Error('locked')) : device.removeItem(key),
  };
  await forgetEarlierInstall(mark, broken, KEYS);
  expect(device.entries.has(SESSION)).toBe(false);
  expect(report).toHaveBeenCalled();
  expect(mark.exists()).toBe(false);
  report.mockRestore();
});

it('reports a phone that did not create the mark', async () => {
  const report = jest.spyOn(console, 'error').mockImplementation(() => undefined);
  await forgetEarlierInstall({ exists: () => false, create: () => undefined }, used(), KEYS);
  expect(report).toHaveBeenCalled();
  report.mockRestore();
});

it('the storage of a phone deletes what an earlier installation left', async () => {
  const entries = new Map([
    [KEPT_DATA, '1'],
    [`${KEPT_DATA}.0`, 'items'],
    [SESSION, '1'],
    [`${SESSION}.0`, 'session'],
    ['preferences', '1'],
    ['preferences.0', 'dark'],
  ]);
  const files = new Set<string>();
  jest.doMock('@/lib/env', () => ({
    config: { supabase: { url: 'https://example.supabase.co', publishableKey: 'x' } },
  }));
  jest.doMock('expo-secure-store', () => ({
    getItemAsync: (key: string) => Promise.resolve(entries.get(key) ?? null),
    deleteItemAsync: (key: string) => Promise.resolve(entries.delete(key)).then(() => undefined),
  }));
  jest.doMock('expo-file-system', () => ({
    Paths: { document: 'document' },
    File: class {
      constructor(
        private folder: string,
        private name: string,
      ) {}
      get exists() {
        return files.has(`${this.folder}/${this.name}`);
      }
      create() {
        files.add(`${this.folder}/${this.name}`);
      }
    },
  }));
  let storage = fakeStorage() as Pick<ReturnType<typeof fakeStorage>, 'getItem'>;
  jest.isolateModules(() => {
    ({ storage } = jest.requireActual<{ storage: typeof storage }>('@/lib/storage.native'));
  });
  expect(await storage.getItem(KEPT_DATA)).toBeNull();
  expect(await storage.getItem(SESSION)).toBeNull();
  expect([...entries.keys()]).toEqual(['preferences', 'preferences.0']);
  expect(await storage.getItem('preferences')).toBe('dark');
  expect([...files]).toEqual(['document/installed']);
});
