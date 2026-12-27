import { FlatList, StyleSheet, View } from 'react-native';
import type { ListProps } from './component.types';
import { Line } from './line.native';
import { spacing } from './tokens';

export function List<Entry>({
  entries,
  keyOf,
  renderEntry,
  empty,
  header,
  footer,
}: ListProps<Entry>) {
  return (
    <FlatList
      contentContainerStyle={styles.content}
      data={entries}
      ItemSeparatorComponent={Line}
      keyExtractor={keyOf}
      ListEmptyComponent={<View style={styles.empty}>{empty}</View>}
      ListFooterComponent={<>{footer}</>}
      ListHeaderComponent={<>{header}</>}
      renderItem={({ item }) => <>{renderEntry(item)}</>}
    />
  );
}

const styles = StyleSheet.create({
  content: { paddingBottom: spacing.large },
  empty: { paddingHorizontal: spacing.page },
});
