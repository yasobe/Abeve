import { LOCALE_NAMES, LOCALES } from '@repo/shared';
import { AppText, Button, spacing, useTheme } from '@repo/ui/native';
import { useEffect, type ReactNode } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { setPageTitle } from './lib/page-title';
import { usePreferences } from './preferences';

/** The name of the screen: a heading for everyone, and the title of the tab in a browser. */
export function PageTitle({ children }: { children: string }) {
  useEffect(() => {
    setPageTitle(children);
  }, [children]);
  const { colors } = useTheme();
  return (
    <View style={[styles.title, { backgroundColor: colors.background }]}>
      <AppText kind="title">{children}</AppText>
    </View>
  );
}

/** A screen that scrolls, so nothing is cut when the text is large or the keyboard is open. */
export function Page({ title, children }: { title: string; children: ReactNode }) {
  const { colors } = useTheme();
  return (
    <ScrollView
      automaticallyAdjustKeyboardInsets
      keyboardShouldPersistTaps="handled"
      style={{ backgroundColor: colors.content }}
    >
      <PageTitle>{title}</PageTitle>
      <View style={styles.content}>{children}</View>
    </ScrollView>
  );
}

/** For screens before sign-in, where there are no settings yet. */
export function LanguageButtons() {
  const { locale, set } = usePreferences();
  return (
    <View style={styles.languages}>
      {LOCALES.filter((other) => other !== locale).map((other) => (
        <Button
          key={other}
          kind="quiet"
          label={LOCALE_NAMES[other]}
          onPress={() => {
            set({ locale: other });
          }}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  title: { paddingBottom: 12, paddingHorizontal: spacing.page, paddingTop: spacing.large },
  content: { gap: spacing.medium, padding: spacing.page, paddingTop: spacing.medium },
  languages: { alignItems: 'flex-start' },
});
