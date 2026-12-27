import { StyleSheet, View } from 'react-native';
import { useTheme } from './theme.native';

/** Between two rows of the same kind, and never around them. */
export function Line() {
  const { colors, line, lineInset } = useTheme();
  return (
    // An empty part and not a margin: in a browser a margin ignores the direction of the screen.
    <View style={styles.row}>
      <View style={{ width: lineInset }} />
      <View style={[styles.line, { backgroundColor: colors.border, height: line.row }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row' },
  line: { flex: 1 },
});
