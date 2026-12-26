import {
  ITEM_TITLE_MAX,
  newItemSchema,
  readItemDraft,
  reportProblem,
  trackUsage,
  type ItemRepository,
} from '@repo/shared';
import { Button, Field, Loading, Message } from '@repo/ui/native';
import { useEffect, useRef, useState } from 'react';
import { useConnection } from './connection';
import type { TextStorage } from './lib/chunked-storage';
import { Page } from './page';
import { useTranslate } from './preferences';
import { itemDraftKey, useDraft } from './use-draft';

interface NewItemScreenProps {
  repository: ItemRepository;
  storage: TextStorage;
  userId: string;
  newId: () => string;
  /** After saving, and when the person goes back. What was typed stays until it is saved. */
  onClose: () => void;
}

export function NewItemScreen({ repository, storage, userId, newId, onClose }: NewItemScreenProps) {
  const t = useTranslate();
  const { isOnline } = useConnection();
  const { draft, change, forget } = useDraft(storage, itemDraftKey(userId), readItemDraft);
  const [isBusy, setIsBusy] = useState(false);
  const [state, setState] = useState<'typing' | 'invalid' | 'failed'>('typing');

  const isOpen = useRef(false);
  useEffect(() => {
    isOpen.current = true;
    return () => {
      isOpen.current = false;
    };
  }, []);

  if (draft === null) return <Loading label={t('status.loading')} />;

  const save = async () => {
    if (isBusy) return;
    if (draft.id === null || !newItemSchema.safeParse(draft).success) {
      setState('invalid');
      return;
    }
    setIsBusy(true);
    setState('typing');
    try {
      await repository.create({ id: draft.id, title: draft.title });
      trackUsage({ name: 'item_created' });
      // The person may have gone back meanwhile, and typed something else in a new screen.
      await forget((kept) => kept.id === draft.id);
      if (isOpen.current) onClose();
    } catch (error) {
      reportProblem('Saving the item failed', error);
      setState('failed');
    } finally {
      setIsBusy(false);
    }
  };

  return (
    <Page title={t('items.new')}>
      <Field
        isReadOnly={isBusy}
        label={t('items.name')}
        onChangeText={(title) => {
          setState('typing');
          change({ id: newId(), title });
        }}
        onSubmit={() => void save()}
        problem={state === 'invalid' ? t('items.invalidName', { max: ITEM_TITLE_MAX }) : null}
        value={draft.title}
      />
      {state === 'failed' && (
        <Message kind="problem">{t(isOnline ? 'items.saveFailed' : 'items.saveOffline')}</Message>
      )}
      <Button
        disabled={isBusy}
        kind="main"
        label={t(state === 'failed' ? 'action.retry' : 'items.save')}
        onPress={() => void save()}
      />
      <Button label={t('action.back')} onPress={onClose} />
    </Page>
  );
}
