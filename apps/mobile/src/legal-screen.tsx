import { LEGAL_PAGES } from '@repo/shared';
import { AppText, Button, Message, spacing } from '@repo/ui/native';
import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { Page } from './page';
import { useTranslate } from './preferences';

/** The app has settings for deleting an account, so that page is only on the website. */
type AppLegalPage = 'privacy' | 'terms';

/** The stores ask that a person can read these inside the app, also before sign-in. */
export function LegalScreen({ name }: { name: AppLegalPage }) {
  const t = useTranslate();
  const { title, sections } = LEGAL_PAGES[name];
  return (
    <Page title={t(title)}>
      <Message>{t('legal.draft')}</Message>
      {sections.map((section) => (
        <View key={section.title} style={styles.section}>
          <AppText kind="heading">{t(section.title)}</AppText>
          {section.texts.map((text) => (
            <AppText key={text}>{t(text)}</AppText>
          ))}
        </View>
      ))}
      <Button
        label={t('action.back')}
        onPress={() => {
          // Someone who opened the address directly has nothing to go back to.
          if (router.canGoBack()) router.back();
          else router.replace('/');
        }}
      />
    </Page>
  );
}

export function LegalLinks() {
  const t = useTranslate();
  return (
    <View style={styles.links}>
      <Button
        label={t('privacy.title')}
        onPress={() => {
          router.push('/privacy');
        }}
      />
      <Button
        label={t('terms.title')}
        onPress={() => {
          router.push('/terms');
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: spacing.small },
  links: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.small },
});
