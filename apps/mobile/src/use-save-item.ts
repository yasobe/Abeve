import {
  readItemDraft,
  reportProblem,
  TooManyItemsError,
  trackUsage,
  type Item,
  type ItemRepository,
} from '@repo/shared';
import {
  useMutation,
  useMutationState,
  useQueryClient,
  type MutationState,
} from '@tanstack/react-query';
import type { TextStorage } from './lib/chunked-storage';
import { itemsKey, type ItemPages } from './lib/kept-data';
import { forgetDraft, itemDraftKey } from './use-draft';

interface SavedText {
  /** Chosen on the device, so saving the same text again never creates a second item. */
  id: string;
  title: string;
}

const isNew = ({ pages }: ItemPages, id: string) =>
  !pages.some(({ items }) => items.some((item) => item.id === id));

/**
 * Saves items in the background. A save goes on after the screen that started it was closed, and every
 * screen sees the ones that are on their way or failed.
 */
export function useSaveItem(repository: ItemRepository, storage: TextStorage, userId: string) {
  const client = useQueryClient();
  const mutationKey = ['save-item', userId];

  const { mutate } = useMutation({
    mutationKey,
    mutationFn: (text: SavedText) => repository.create(text),
    onSuccess: async (saved, { id }) => {
      trackUsage({ name: 'item_created' });
      // The person may already be typing something else, and that stays.
      await forgetDraft(storage, itemDraftKey(userId), readItemDraft, (kept) => kept.id === id);
      // An answer that left before the item was saved must not hide it.
      await client.cancelQueries({ queryKey: ['items', userId] });
      client.setQueryData<ItemPages>(itemsKey(userId), (old) => {
        const [first, ...rest] = old?.pages ?? [];
        if (!old || !first || !isNew(old, saved.id)) return old;
        return { ...old, pages: [{ ...first, items: [saved, ...first.items] }, ...rest] };
      });
      void client.invalidateQueries({ queryKey: ['items', userId] });
    },
    onError: (error) => {
      // A full list is not a fault of the app.
      if (!(error instanceof TooManyItemsError)) reportProblem('Saving the item failed', error);
    },
  });

  const saves = useMutationState({
    filters: { mutationKey },
    select: ({ state }) => state as MutationState<Item, Error, SavedText>,
  });
  const withStatus = (status: 'pending' | 'error') =>
    saves.flatMap((save) =>
      save.status === status && save.variables
        ? [{ ...save.variables, isListFull: save.error instanceof TooManyItemsError }]
        : [],
    );

  /** Stops showing that this text was not saved. */
  const dismiss = (id: string) => {
    const cache = client.getMutationCache();
    for (const failed of cache.findAll({ mutationKey, status: 'error' })) {
      if ((failed.state.variables as SavedText | undefined)?.id === id) cache.remove(failed);
    }
  };
  return {
    pending: withStatus('pending'),
    failed: withStatus('error'),
    dismiss,
    /** `onSaved` is called only while the screen that asked is still open. */
    save: ({ id, title }: SavedText, onSaved?: () => void) => {
      dismiss(id);
      mutate({ id, title }, { onSuccess: () => onSaved?.() });
    },
  };
}
