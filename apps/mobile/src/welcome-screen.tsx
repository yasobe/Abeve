import { AppText, Button, Message } from '@repo/ui/native';
import { useState } from 'react';
import { LanguageButtons, Page } from './page';
import { useTranslate } from './preferences';

// PLACEHOLDER texts. They are marked as temporary on the screen, until the product is known.
const STEPS = [
  { title: 'welcome.first.title', text: 'welcome.first.text' },
  { title: 'welcome.second.title', text: 'welcome.second.text' },
  { title: 'welcome.third.title', text: 'welcome.third.text' },
] as const;

/** Shown once on every device. */
export function WelcomeScreen({ onDone }: { onDone: () => void }) {
  const t = useTranslate();
  const [index, setIndex] = useState(0);
  const step = STEPS[index];
  if (step === undefined) return null;
  const isLast = index === STEPS.length - 1;

  return (
    <Page title={t(step.title)}>
      <AppText color="textMuted" kind="small">
        {t('welcome.step', { current: index + 1, total: STEPS.length })}
      </AppText>
      <AppText>{t(step.text)}</AppText>
      <Message>{t('welcome.temporary')}</Message>
      <Button
        kind="main"
        label={t(isLast ? 'welcome.start' : 'welcome.next')}
        onPress={
          isLast
            ? onDone
            : () => {
                setIndex(index + 1);
              }
        }
      />
      {!isLast && <Button kind="quiet" label={t('welcome.skip')} onPress={onDone} />}
      <LanguageButtons />
    </Page>
  );
}
