import { TabList, TabSlot, Tabs, TabTrigger } from 'expo-router/ui';
import { StyleSheet } from 'react-native';
import { useTheme } from '@repo/ui/native';
import { useTranslate } from '@/preferences';
import { TabButton } from '@/tab-button';

/** The navigation that is always there. The router reads the list of screens from these triggers. */
export default function TabsLayout() {
  const t = useTranslate();
  const { colors, line, tabs } = useTheme();
  return (
    <Tabs style={[styles.tabs, { backgroundColor: colors.content }]}>
      <TabSlot style={styles.screen} />
      <TabList
        aria-label={t('nav.label')}
        role="tablist"
        style={
          tabs === 'pill'
            ? [styles.pill, { backgroundColor: colors.text }]
            : {
                backgroundColor: colors.surface,
                borderColor: colors.border,
                borderTopWidth: line.row,
              }
        }
      >
        <TabTrigger asChild href="/" name="items">
          <TabButton icon="list" label={t('nav.items')} />
        </TabTrigger>
        <TabTrigger asChild href="/settings" name="settings">
          <TabButton icon="settings" label={t('nav.settings')} />
        </TabTrigger>
      </TabList>
    </Tabs>
  );
}

const styles = StyleSheet.create({
  tabs: { flex: 1 },
  // Without a fixed height a long screen pushes the navigation off the display.
  screen: { flexBasis: 0, flexGrow: 1, flexShrink: 1 },
  pill: { alignSelf: 'center', borderRadius: 32, marginVertical: 8, padding: 4 },
});
