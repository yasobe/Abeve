import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import type { TabsProps } from './component.types';
import { AppText } from './text.native';
import { useTheme } from './theme.native';
import { spacing, touchSize } from './tokens';

export function Tabs({ label, tabs }: TabsProps) {
  const { colors, line } = useTheme();
  const [open, setOpen] = useState(tabs[0]?.id);
  const chosen = tabs.find((tab) => tab.id === open);
  return (
    <View>
      <View
        aria-label={label}
        role="tablist"
        style={[styles.tabs, { borderColor: colors.border, borderBottomWidth: line.row }]}
      >
        {tabs.map((tab) => (
          <Pressable
            aria-selected={tab.id === open}
            key={tab.id}
            onPress={() => {
              setOpen(tab.id);
            }}
            role="tab"
            style={[
              styles.tab,
              // The line marks the open tab, also without colors.
              { borderColor: tab.id === open ? colors.accent : 'transparent' },
            ]}
          >
            <AppText color={tab.id === open ? 'text' : 'textMuted'} isBold>
              {tab.label}
            </AppText>
          </Pressable>
        ))}
      </View>
      <View aria-label={chosen?.label} role="tabpanel" style={styles.panel}>
        {chosen?.content}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  tabs: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.small },
  tab: {
    alignItems: 'center',
    borderBottomWidth: 3,
    justifyContent: 'center',
    minHeight: touchSize,
    minWidth: touchSize,
    paddingHorizontal: 12,
  },
  panel: { gap: spacing.medium, paddingVertical: spacing.medium },
});
