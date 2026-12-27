import { createMemoryItemRepository, createMemoryUserSettings } from '@repo/shared';
import { fireEvent, screen, waitFor } from '@testing-library/react-native';
import { ItemListScreen } from '@/item-list-screen';
import { KEPT_DATA } from '@/lib/chunked-storage';
import { createKeptData, itemsKey, settingsKey } from '@/lib/kept-data';
import { itemDraftKey } from '@/use-draft';
import { fakeStorage, renderScreen } from './support';

const ME = 'user-1';
const OTHER = 'user-2';
const items = (count: number) =>
  Array.from({ length: count }, (_, i) => ({
    id: `00000000-0000-4000-8000-${String(i).padStart(12, '0')}`,
    title: `Item ${String(i + 1)}`,
    createdAt: '2026-01-01T09:00:00.000Z',
  }));
const pages = (count: number, hasMore = false) => ({
  pages: [{ items: items(count), hasMore }],
  pageParams: [null],
});

/** A device on which this person used the app. */
async function usedBy(userId: string, storage = fakeStorage()) {
  const kept = createKeptData(storage);
  await kept.open(userId);
  kept.client.setQueryData(itemsKey(userId), pages(2));
  kept.client.setQueryData(settingsKey(userId), await createMemoryUserSettings().get());
  return { kept, storage };
}

it('opens with what was kept, before the server answered', async () => {
  const { storage } = await usedBy(ME);
  const { client, open } = createKeptData(storage);
  await open(ME);
  const repository = createMemoryItemRepository();
  const listPage = jest.spyOn(repository, 'listPage').mockReturnValue(new Promise(() => undefined));
  await renderScreen(
    <ItemListScreen
      isSampleData={false}
      onNew={jest.fn()}
      repository={repository}
      storage={storage}
      userId={ME}
    />,
    { client },
  );
  expect(screen.getByText('Item 1')).toBeTruthy();
  // It is only the beginning: the newer list is already on its way, once.
  expect(listPage).toHaveBeenCalledTimes(1);
  expect(client.getQueryData(settingsKey(ME))).toMatchObject({ pushEnabled: true });
});

it('keeps showing it when the server did not answer, and says so', async () => {
  const log = jest.spyOn(console, 'error').mockImplementation(() => undefined);
  const { storage } = await usedBy(ME);
  const { client, open } = createKeptData(storage);
  await open(ME);
  const repository = createMemoryItemRepository();
  jest.spyOn(repository, 'listPage').mockRejectedValueOnce(new Error('offline'));
  await renderScreen(
    <ItemListScreen
      isSampleData={false}
      onNew={jest.fn()}
      repository={repository}
      storage={storage}
      userId={ME}
    />,
    { client },
  );
  expect(await screen.findByText('לא הצלחנו לטעון את הנתונים.')).toBeTruthy();
  expect(screen.getByText('Item 1')).toBeTruthy();
  expect(storage.entries.get(KEPT_DATA)).toContain('Item 1');
  await fireEvent.press(screen.getByRole('button', { name: 'ניסיון נוסף' }));
  expect(await screen.findByText('אין עדיין פריטים.')).toBeTruthy();
  log.mockRestore();
});

it('never shows it to another person, and deletes it', async () => {
  const { storage } = await usedBy(ME);
  const { client, open } = createKeptData(storage);
  await open(OTHER);
  expect(client.getQueryCache().getAll()).toEqual([]);
  expect(storage.entries.has(KEPT_DATA)).toBe(false);
});

it('forgets the last person when another one signs in without a sign-out between', async () => {
  const { kept, storage } = await usedBy(ME);
  await kept.open(OTHER);
  expect(kept.client.getQueryData(itemsKey(ME))).toBeUndefined();
  expect(storage.entries.has(KEPT_DATA)).toBe(false);
});

it('deletes everything when nobody is signed in, also what is just being written', async () => {
  const { kept, storage } = await usedBy(ME);
  expect(storage.entries.has(KEPT_DATA)).toBe(true);
  kept.client.setQueryData(itemsKey(ME), pages(3));
  await kept.clear();
  expect(storage.entries.has(KEPT_DATA)).toBe(false);
  expect(kept.client.getQueryCache().getAll()).toEqual([]);
  // An answer that arrives after the sign-out stays out of the device.
  kept.client.setQueryData(itemsKey(ME), pages(3));
  await Promise.resolve();
  expect(storage.entries.has(KEPT_DATA)).toBe(false);
});

it('deletes the draft of the person as well, and no other', async () => {
  const { kept, storage } = await usedBy(ME);
  await storage.setItem(itemDraftKey(ME), 'a draft');
  await storage.setItem('locale', 'en');
  await kept.clear();
  expect([...storage.entries.keys()]).toEqual(['locale']);
});

it('puts nothing back when the person signed out meanwhile', async () => {
  const { storage } = await usedBy(ME);
  const { client, open, clear } = createKeptData(storage);
  await Promise.all([open(ME), clear()]);
  expect(client.getQueryCache().getAll()).toEqual([]);
});

it('keeps only the first page, and never a search', async () => {
  const { kept, storage } = await usedBy(ME);
  kept.client.setQueryData(itemsKey(ME), pages(25));
  kept.client.setQueryData(itemsKey(ME, 'secret'), pages(1));
  const text = storage.entries.get(KEPT_DATA) ?? '';
  const stored = JSON.parse(text) as { items: { items: unknown[]; hasMore: boolean } };
  expect(stored.items.items).toHaveLength(20);
  expect(stored.items.hasMore).toBe(true);
  expect(text).not.toContain('secret');
});

it('starts empty, and goes on, when the device cannot read or write', async () => {
  const log = jest.spyOn(console, 'error').mockImplementation(() => undefined);
  const broken = () => Promise.reject(new Error('locked'));
  const kept = createKeptData({ getItem: broken, setItem: broken, removeItem: broken });
  await kept.open(ME);
  kept.client.setQueryData(itemsKey(ME), pages(1));
  await waitFor(() => {
    expect(log).toHaveBeenCalledTimes(2);
  });
  expect(kept.client.getQueryData(itemsKey(ME))).toBeTruthy();
  log.mockRestore();
});
