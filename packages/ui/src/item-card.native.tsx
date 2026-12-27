import { StyleSheet, View } from 'react-native';
import type { ItemCardProps } from './item-card.types';
import { AppText } from './text.native';
import { useTheme } from './theme.native';
import { spacing } from './tokens';

export function ItemCard({ title, subtitle }: ItemCardProps) {
  const { rows } = useTheme();
  const isApart = rows === 'apart';
  return (
    <View style={[styles.row, isApart && styles.apart]}>
      <View style={isApart && styles.title}>
        <AppText kind="row">{title}</AppText>
      </View>
      <AppText color="textMuted" kind="small">
        {subtitle}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    gap: 2,
    paddingHorizontal: spacing.page,
    paddingVertical: 14,
  },
  apart: {
    alignItems: 'baseline',
    columnGap: spacing.medium,
    flexDirection: 'row',
    // A long title, or large text, moves the details to a line of their own.
    flexWrap: 'wrap',
  },
  title: { flexGrow: 1, flexShrink: 1 },
});
