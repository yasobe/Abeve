import {
  ITEM_PAGE_SIZE,
  readKeptData,
  reportProblem,
  type ItemPage,
  type KeptData,
  type UserSettings,
} from '@repo/shared';
import { QueryCache, QueryClient, type InfiniteData } from '@tanstack/react-query';
import { itemDraftKey } from '../use-draft';
import { KEPT_DATA, type TextStorage } from './chunked-storage';

export type ItemPages = InfiniteData<ItemPage, ItemPage['items'][number] | null>;

/** Every key starts with what it is, and then whose it is, so two people never share an answer. */
export const itemsKey = (userId: string, search = '') => ['items', userId, search] as const;
export const settingsKey = (userId: string) => ['settings', userId] as const;

export interface KeptStore {
  client: QueryClient;
  /** This person is signed in. Puts back what this device keeps for them, and deletes what it keeps for others. */
  open: (userId: string) => Promise<void>;
  /** Nobody is signed in. Deletes everything, also a draft, from the memory and from the device. */
  clear: () => Promise<void>;
}

/**
 * What was already loaded, in memory and on the device, so a screen opens with it while newer data is
 * on its way. The device keeps the first page of the list and the settings. A search is never kept.
 */
export function createKeptData(device: TextStorage): KeptStore {
  const client = new QueryClient({
    defaultOptions: {
      // The app knows only roughly whether there is internet, so a request is always tried.
      queries: { networkMode: 'always', retry: false, gcTime: Infinity },
      mutations: { networkMode: 'always', retry: false, gcTime: Infinity },
    },
    queryCache: new QueryCache({
      onError: (error) => {
        reportProblem('Loading failed', error);
      },
    }),
  });
  let owner: string | null = null;
  let written = '';

  const keep = (userId: string) => {
    const first = client.getQueryData<ItemPages>(itemsKey(userId))?.pages[0];
    const settings = client.getQueryData<UserSettings>(settingsKey(userId));
    // A new item is added to the first page, so it may hold more than one page.
    const items = first && {
      items: first.items.slice(0, ITEM_PAGE_SIZE),
      hasMore: first.hasMore || first.items.length > ITEM_PAGE_SIZE,
    };
    const text = JSON.stringify({ userId, items, settings } satisfies KeptData);
    if (text === written) return;
    written = text;
    device.setItem(KEPT_DATA, text).catch((error: unknown) => {
      written = '';
      reportProblem('Keeping data on the device failed', error);
    });
  };
  client.getQueryCache().subscribe((event) => {
    if (owner !== null && event.type === 'updated' && event.action.type === 'success') keep(owner);
  });

  const clear = async () => {
    const last = owner;
    owner = null;
    written = '';
    client.clear();
    // The device works in order, so a write that already started is deleted as well.
    await Promise.all([
      device.removeItem(KEPT_DATA),
      // Someone who was signed out from another device pressed nothing here, so no screen does this.
      last !== null && device.removeItem(itemDraftKey(last)),
    ]);
  };

  const putBack = (userId: string, { items, settings }: KeptData) => {
    // Old on purpose: a screen shows it, and asks for newer data at once.
    const old = { updatedAt: 0 };
    if (items) {
      client.setQueryData<ItemPages>(itemsKey(userId), { pages: [items], pageParams: [null] }, old);
    }
    if (settings) client.setQueryData(settingsKey(userId), settings, old);
  };

  return {
    client,
    clear,
    open: async (userId) => {
      if (owner === userId) return;
      if (owner !== null) client.clear();
      owner = userId;
      written = '';
      try {
        const text = await device.getItem(KEPT_DATA);
        // Meanwhile the person may have signed out.
        if (text === null || owner !== userId) return;
        const kept = readKeptData(text, userId);
        if (kept) putBack(userId, kept);
        else await device.removeItem(KEPT_DATA);
      } catch (error) {
        reportProblem('Reading kept data failed', error);
      }
    },
  };
}
