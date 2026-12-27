import { formatDate, MAX_ITEMS, type PagedItemRepository } from '@repo/shared';
import {
  Button,
  EmptyState,
  ErrorState,
  Field,
  ItemCard,
  List,
  Loading,
  Message,
  spacing,
} from '@repo/ui/native';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import type { TextStorage } from './lib/chunked-storage';
import { PageTitle } from './page';
import { usePreferences } from './preferences';
import { useItems } from './use-items';
import { useSaveItem } from './use-save-item';

interface ItemListScreenProps {
  repository: PagedItemRepository;
  storage: TextStorage;
  userId: string;
  isSampleData: boolean;
  onNew: () => void;
  /** Grows every time the person comes back to this screen. */
  visit?: number;
}

export function ItemListScreen({
  repository,
  storage,
  userId,
  isSampleData,
  onNew,
  visit = 0,
}: ItemListScreenProps) {
  const { t, locale } = usePreferences();
  const [search, setSearch] = useState('');
  const { items, status, isAnswered, retry, more } = useItems(repository, userId, search, visit);
  const { pending, failed, save, dismiss } = useSaveItem(repository, storage, userId);
  const isSearching = search.trim() !== '';

  // An item that is already in the list was saved, also when the answer about it was lost.
  const isListed = (id: string) => items.some((item) => item.id === id);
  const onTheirWay = isSearching ? [] : pending.filter(({ id }) => !isListed(id)).reverse();
  const notSaved = failed.filter(({ id }) => !isListed(id));
  const entries = [
    ...onTheirWay.map(({ id, title }) => ({ id, title, note: t('items.saving') })),
    ...items.map(({ id, title, createdAt }) => ({
      id,
      title,
      note: formatDate(locale, createdAt),
    })),
  ];

  return (
    <List
      empty={isAnswered && <EmptyState text={t(isSearching ? 'items.notFound' : 'items.empty')} />}
      entries={entries}
      footer={
        more.isThere && (
          <View style={styles.below}>
            {more.hasFailed && <Message kind="problem">{t('status.loadFailed')}</Message>}
            {more.isBusy && <Loading label={t('status.loading')} />}
            <Button
              disabled={more.isBusy}
              label={t(more.hasFailed ? 'action.retry' : 'items.more')}
              onPress={more.load}
            />
          </View>
        )
      }
      header={
        <>
          <PageTitle>{t('items.title')}</PageTitle>
          <View style={styles.above}>
            {isSampleData && <Message>{t('status.sampleData')}</Message>}
            <Button kind="main" label={t('items.new')} onPress={onNew} />
            {notSaved.map(({ id, title, isListFull }) => (
              <View key={id} style={styles.failed}>
                <Message kind="problem">
                  {isListFull
                    ? t('items.tooMany', { max: MAX_ITEMS })
                    : t('items.notSaved', { title })}
                </Message>
                {!isListFull && (
                  <Button
                    label={t('action.retry')}
                    onPress={() => {
                      save({ id, title });
                    }}
                  />
                )}
                <Button
                  kind="quiet"
                  label={t('action.close')}
                  onPress={() => {
                    dismiss(id);
                  }}
                />
              </View>
            ))}
            {(items.length > 0 || search !== '') && (
              <Field
                kind="search"
                label={t('items.search')}
                onChangeText={setSearch}
                value={search}
              />
            )}
            {status === 'loading' && <Loading label={t('status.loading')} />}
            {status === 'failed' && (
              <ErrorState
                onRetry={retry}
                retryLabel={t('action.retry')}
                text={t('status.loadFailed')}
              />
            )}
          </View>
        </>
      }
      keyOf={({ id }) => id}
      renderEntry={({ title, note }) => <ItemCard subtitle={note} title={title} />}
    />
  );
}

const styles = StyleSheet.create({
  above: {
    gap: spacing.medium,
    paddingBottom: spacing.small,
    paddingHorizontal: spacing.page,
    paddingTop: spacing.medium,
  },
  below: { gap: spacing.medium, paddingHorizontal: spacing.page, paddingTop: spacing.medium },
  failed: { gap: spacing.small },
});
