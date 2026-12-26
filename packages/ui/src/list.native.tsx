import { FlatList, StyleSheet, View } from 'react-native';
import type { ListProps } from './component.types';
import { spacing } from './tokens';

export function List<Entry>({ entries, keyOf, renderEntry, empty, header }: ListProps<Entry>) {
  return (
    <FlatList
      contentContainerStyle={styles.content}
      data={entries}
      keyExtractor={keyOf}
      ListEmptyComponent={<View>{empty}</View>}
      ListHeaderComponent={<View style={styles.header}>{header}</View>}
      renderItem={({ item }) => <>{renderEntry(item)}</>}
    />
  );
}

const styles = StyleSheet.create({
  content: { gap: spacing.small, padding: spacing.medium },
  header: { gap: spacing.medium, paddingBottom: spacing.small },
});
