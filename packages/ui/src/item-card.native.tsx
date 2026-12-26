import { StyleSheet, View } from 'react-native';
import type { ItemCardProps } from './item-card.types';
import { AppText } from './text.native';
import { useTheme } from './theme.native';
import { radius, spacing } from './tokens';

export function ItemCard({ title, subtitle }: ItemCardProps) {
  const { colors } = useTheme();
  return (
    <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
      <AppText isBold>{title}</AppText>
      <AppText color="textMuted" kind="small">
        {subtitle}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: radius, borderWidth: 1, padding: spacing.medium },
});
