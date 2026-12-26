import { StyleSheet, View } from 'react-native';
import type { MessageProps } from './component.types';
import { AppText } from './text.native';
import { useTheme } from './theme.native';
import { radius, spacing } from './tokens';

/** `accessible` makes the whole message one stop for a screen reader. */
export function Message({ kind = 'notice', children }: MessageProps) {
  const { colors } = useTheme();
  if (kind === 'problem') {
    return (
      <View accessible aria-live="polite" role="alert">
        <AppText color="danger">{children}</AppText>
      </View>
    );
  }
  return (
    <View
      accessible
      role="note"
      style={[styles.notice, { backgroundColor: colors.noticeBackground }]}
    >
      <AppText color="noticeText">{children}</AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  notice: { borderRadius: radius, padding: spacing.medium },
});
