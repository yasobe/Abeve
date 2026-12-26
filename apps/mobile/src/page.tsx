import { LOCALE_NAMES, LOCALES } from '@repo/shared';
import { AppText, Button, spacing } from '@repo/ui/native';
import { useEffect, type ReactNode } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { setPageTitle } from './lib/page-title';
import { usePreferences } from './preferences';

/** The name of the screen: a heading for everyone, and the title of the tab in a browser. */
export function PageTitle({ children }: { children: string }) {
  useEffect(() => {
    setPageTitle(children);
  }, [children]);
  return <AppText kind="title">{children}</AppText>;
}

/** A screen that scrolls, so nothing is cut when the text is large or the keyboard is open. */
export function Page({ title, children }: { title: string; children: ReactNode }) {
  return (
    <ScrollView
      automaticallyAdjustKeyboardInsets
      contentContainerStyle={styles.page}
      keyboardShouldPersistTaps="handled"
    >
      <PageTitle>{title}</PageTitle>
      {children}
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
  page: { gap: spacing.medium, padding: spacing.medium },
  languages: { alignItems: 'flex-start' },
});
