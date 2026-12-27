import { StyleSheet, View } from 'react-native';
import type { BarChartProps } from './component.types';
import { partOf } from './part-of';
import { AppText } from './text.native';
import { useTheme } from './theme.native';
import { spacing } from './tokens';

/** All the bars start at one line and share one scale. One color, because they measure one thing. */
export function BarChart({ title, bars }: BarChartProps) {
  const { colors } = useTheme();
  return (
    <View style={styles.chart}>
      <AppText isBold>{title}</AppText>
      <View aria-label={title} role="list" style={styles.bars}>
        {bars.map(({ label, value }) => (
          <View accessible key={label} role="listitem" style={styles.bar}>
            <View style={styles.words}>
              <AppText kind="small">{label}</AppText>
              <AppText isBold kind="small">
                {value}
              </AppText>
            </View>
            <View style={styles.line}>
              <View style={[styles.start, { backgroundColor: colors.controlBorder }]} />
              <View
                style={[
                  styles.fill,
                  { backgroundColor: colors.accent, width: partOf(value, bars) },
                ]}
              />
            </View>
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  chart: { gap: 12 },
  bars: { gap: 12 },
  bar: { gap: 4 },
  words: { flexDirection: 'row', gap: spacing.medium, justifyContent: 'space-between' },
  line: { flexDirection: 'row', height: 10 },
  start: { width: 1 },
  fill: { height: '100%' },
});
