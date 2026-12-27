import { AppText, Icon, touchSize, useTheme } from '@repo/ui/native';
import type { TabTriggerSlotProps } from 'expo-router/ui';
import { Pressable, StyleSheet } from 'react-native';

interface TabButtonProps extends Omit<TabTriggerSlotProps, 'ref'> {
  label: string;
  icon: 'list' | 'settings';
}

/** `isFocused`, `href` and `onPress` arrive from the router. */
export function TabButton({ label, icon, isFocused = false, ...props }: TabButtonProps) {
  const { colors, tabs } = useTheme();
  // On the dark pill the colors change places.
  const ink = tabs === 'pill' ? 'content' : isFocused ? 'accent' : 'textMuted';
  const color = tabs === 'pill' && isFocused ? 'onHighlight' : ink;
  return (
    <Pressable
      {...props}
      aria-selected={isFocused}
      role="tab"
      style={[
        styles.tab,
        tabs === 'pill' ? styles.inPill : styles.wide,
        tabs === 'pill' && isFocused && { backgroundColor: colors.highlight },
        tabs === 'underline' && styles.underline,
        tabs === 'underline' && { borderColor: isFocused ? colors.accent : 'transparent' },
      ]}
    >
      {tabs !== 'underline' && (
        // A full shape marks the open tab, also without colors.
        <Icon color={color} name={isFocused ? `${icon}Open` : icon} />
      )}
      <AppText color={color} isBold={isFocused} kind={tabs === 'underline' ? 'body' : 'small'}>
        {label}
      </AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  tab: {
    alignItems: 'center',
    gap: 2,
    justifyContent: 'center',
    minHeight: touchSize + 8,
    padding: 8,
  },
  wide: { flex: 1 },
  inPill: { borderRadius: 28, flexDirection: 'row', gap: 8, paddingHorizontal: 20 },
  underline: { borderBottomWidth: 3 },
});
