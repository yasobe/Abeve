import type { Item, ItemRepository } from '@repo/shared';
import { colors, fontSize, ItemCard, radius, spacing } from '@repo/ui';
import { useEffect, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ActionButton } from './form';

type State = { status: 'loading' } | { status: 'error' } | { status: 'ready'; items: Item[] };

interface ItemListScreenProps {
  repository: ItemRepository;
  isSampleData: boolean;
  onOpenAccount?: () => void;
}

export function ItemListScreen({ repository, isSampleData, onOpenAccount }: ItemListScreenProps) {
  const [state, setState] = useState<State>({ status: 'loading' });

  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    // Ignores a late answer after the screen closed or a newer attempt started.
    let current = true;
    repository.list().then(
      (items) => {
        if (current) setState({ status: 'ready', items });
      },
      (error: unknown) => {
        console.error('Loading items failed', error);
        if (current) setState({ status: 'error' });
      },
    );
    return () => {
      current = false;
    };
  }, [repository, attempt]);

  const retry = () => {
    setState({ status: 'loading' });
    setAttempt((count) => count + 1);
  };

  return (
    <SafeAreaView style={styles.screen}>
      <Text accessibilityRole="header" style={styles.title}>
        Items
      </Text>
      {onOpenAccount && <ActionButton label="החשבון שלי" onPress={onOpenAccount} />}
      {isSampleData && <Text style={styles.notice}>נתונים זמניים לדוגמה. עדיין לא מחובר שרת.</Text>}
      {state.status === 'loading' && <ActivityIndicator accessibilityLabel="טוען" />}
      {state.status === 'error' && (
        <View style={styles.list}>
          <Text style={styles.text}>לא הצלחנו לטעון את הנתונים.</Text>
          <Pressable accessibilityRole="button" onPress={retry} style={styles.button}>
            <Text style={styles.text}>ניסיון נוסף</Text>
          </Pressable>
        </View>
      )}
      {state.status === 'ready' && (
        <FlatList
          contentContainerStyle={styles.list}
          data={state.items}
          keyExtractor={(item) => item.id}
          ListEmptyComponent={<Text style={styles.text}>אין עדיין Items.</Text>}
          renderItem={({ item }) => (
            <ItemCard title={item.title} subtitle={item.createdAt.slice(0, 10)} />
          )}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: {
    backgroundColor: colors.background,
    flex: 1,
    gap: spacing.medium,
    padding: spacing.medium,
  },
  title: { color: colors.text, fontSize: fontSize.title, fontWeight: '700' },
  notice: {
    backgroundColor: colors.noticeBackground,
    borderRadius: radius,
    color: colors.noticeText,
    padding: spacing.medium,
    writingDirection: 'rtl',
  },
  text: { color: colors.text, fontSize: fontSize.body, writingDirection: 'rtl' },
  list: { gap: spacing.small },
  button: {
    alignSelf: 'flex-start',
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: radius,
    borderWidth: 1,
    minHeight: 44,
    justifyContent: 'center',
    paddingHorizontal: spacing.medium,
  },
});
