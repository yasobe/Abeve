import {
  ITEM_TITLE_MAX,
  MAX_ITEMS,
  newItemSchema,
  readItemDraft,
  type ItemRepository,
} from '@repo/shared';
import { Button, Field, Loading, Message } from '@repo/ui/native';
import { useState } from 'react';
import { useConnection } from './connection';
import type { TextStorage } from './lib/chunked-storage';
import { Page } from './page';
import { useTranslate } from './preferences';
import { itemDraftKey, useDraft } from './use-draft';
import { useSaveItem } from './use-save-item';

interface NewItemScreenProps {
  repository: ItemRepository;
  storage: TextStorage;
  userId: string;
  newId: () => string;
  /** Once the text is on its way, and when the person goes back. What was typed stays until it is saved. */
  onClose: () => void;
}

export function NewItemScreen({ repository, storage, userId, newId, onClose }: NewItemScreenProps) {
  const t = useTranslate();
  const { isOnline } = useConnection();
  const { draft, change } = useDraft(storage, itemDraftKey(userId), readItemDraft);
  const { save, pending, failed, dismiss } = useSaveItem(repository, storage, userId);
  const [isInvalid, setIsInvalid] = useState(false);
  // An earlier text that is still being saved is on the device too. It is not what this screen is for.
  const [saving] = useState(() => pending.map(({ id }) => id));
  const [sent, setSent] = useState<string | null>(null);

  const isSending = pending.some(({ id }) => id === sent);
  const failure = failed.find(({ id }) => id === sent);

  if (draft === null) return <Loading label={t('status.loading')} />;
  const isEarlier = draft.id !== null && saving.includes(draft.id);
  const { id, title } = isEarlier ? { id: null, title: '' } : draft;

  const submit = () => {
    if (isSending) return;
    if (id === null || !newItemSchema.safeParse({ title }).success) {
      setIsInvalid(true);
      return;
    }
    setSent(id);
    if (isOnline) {
      // The list shows it from now on, also if it fails.
      save({ id, title });
      onClose();
    } else save({ id, title }, onClose);
  };

  return (
    <Page title={t('items.new')}>
      <Field
        isReadOnly={isSending}
        label={t('items.name')}
        onChangeText={(text) => {
          setIsInvalid(false);
          setSent(null);
          // The text that failed is the one that is changed here.
          if (id !== null) dismiss(id);
          change({ id: newId(), title: text });
        }}
        onSubmit={submit}
        problem={isInvalid ? t('items.invalidName', { max: ITEM_TITLE_MAX }) : null}
        value={title}
      />
      {failure && (
        <Message kind="problem">
          {failure.isListFull
            ? t('items.tooMany', { max: MAX_ITEMS })
            : t(isOnline ? 'items.saveFailed' : 'items.saveOffline')}
        </Message>
      )}
      <Button
        disabled={isSending}
        kind="main"
        label={t(failure ? 'action.retry' : 'items.save')}
        onPress={submit}
      />
      <Button label={t('action.back')} onPress={onClose} />
    </Page>
  );
}
