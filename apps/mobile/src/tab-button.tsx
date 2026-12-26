import { AppText, touchSize, useTheme } from '@repo/ui/native';
import type { TabTriggerSlotProps } from 'expo-router/ui';
import { Pressable, StyleSheet } from 'react-native';

/** `isFocused`, `href` and `onPress` arrive from the router. */
export function TabButton({
  label,
  isFocused = false,
  ...props
}: Omit<TabTriggerSlotProps, 'ref'> & { label: string }) {
  const { colors } = useTheme();
  return (
    <Pressable
      {...props}
      aria-selected={isFocused}
      role="tab"
      style={[styles.tab, { borderColor: isFocused ? colors.accent : 'transparent' }]}
    >
      <AppText color={isFocused ? 'accent' : 'textMuted'} isBold={isFocused}>
        {label}
      </AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  tab: {
    alignItems: 'center',
    // The line marks the open tab, also without colors.
    borderTopWidth: 3,
    flex: 1,
    justifyContent: 'center',
    minHeight: touchSize + 8,
    padding: 8,
  },
});
