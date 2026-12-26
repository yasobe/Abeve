import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { Button } from './button.native';
import type { EmptyStateProps, ErrorStateProps, LoadingProps } from './component.types';
import { Message } from './message.native';
import { AppText } from './text.native';
import { useTheme } from './theme.native';
import { spacing } from './tokens';

/** The three things a screen shows when it has no content: loading, error and empty. */

export function Loading({ label }: LoadingProps) {
  const { colors } = useTheme();
  return <ActivityIndicator accessibilityLabel={label} color={colors.accent} size="large" />;
}

export function ErrorState({ text, retryLabel, onRetry }: ErrorStateProps) {
  return (
    <View style={styles.state}>
      <Message kind="problem">{text}</Message>
      <Button label={retryLabel} onPress={onRetry} />
    </View>
  );
}

export function EmptyState({ text, children }: EmptyStateProps) {
  return (
    <View style={styles.state}>
      <AppText color="textMuted">{text}</AppText>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  state: { alignItems: 'flex-start', gap: spacing.medium },
});
