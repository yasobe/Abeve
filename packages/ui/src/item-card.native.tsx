import { StyleSheet, Text, View } from 'react-native';
import type { ItemCardProps } from './item-card.types';
import { colors, fontSize, radius, spacing } from './tokens';

export function ItemCard({ title, subtitle }: ItemCardProps) {
  return (
    <View style={styles.card}>
      <Text style={styles.title}>{title}</Text>
      <Text style={styles.subtitle}>{subtitle}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: radius,
    borderWidth: 1,
    padding: spacing.medium,
  },
  title: {
    color: colors.text,
    fontSize: fontSize.body,
    fontWeight: '700',
    writingDirection: 'rtl',
  },
  subtitle: { color: colors.textMuted, fontSize: fontSize.small, writingDirection: 'rtl' },
});
