import { AppText, Button } from '@repo/ui/native';
import { useRouter } from 'expo-router';
import { Page } from '@/page';
import { useTranslate } from '@/preferences';

export default function NotFoundRoute() {
  const t = useTranslate();
  const router = useRouter();
  return (
    <Page title={t('notFound.title')}>
      <AppText>{t('notFound.text')}</AppText>
      <Button
        label={t('notFound.home')}
        onPress={() => {
          router.replace('/');
        }}
      />
    </Page>
  );
}
