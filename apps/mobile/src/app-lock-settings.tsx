import type { UnlockResult } from '@repo/shared';
import { AppText, Message, spacing, Toggle } from '@repo/ui/native';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useAppLock } from './app-lock';
import { useTranslate } from './preferences';
import { useAction } from './use-action';

/** The choice to lock the app on this phone. Not kept with the account: every phone is different. */
export function AppLockSettings() {
  const t = useTranslate();
  const lock = useAppLock();
  const { isBusy, problem, run } = useAction();
  const [result, setResult] = useState<UnlockResult | null>(null);
  if (lock === null) return null;
  return (
    <View style={styles.section}>
      <AppText kind="heading">{t('settings.lock')}</AppText>
      <Toggle
        disabled={isBusy}
        label={t('settings.lockToggle')}
        onChange={(isOn) => {
          setResult(null);
          void run(async () => {
            setResult(await (isOn ? lock.turnOn() : lock.turnOff()));
          });
        }}
        value={lock.isOn}
      />
      <AppText color="textMuted" kind="small">
        {t('settings.lockNote')}
      </AppText>
      {result !== null && result !== 'unlocked' && (
        <Message kind="problem">{t(`settings.lock.${result}`)}</Message>
      )}
      {problem !== null && <Message kind="problem">{t(problem)}</Message>}
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: spacing.small, paddingTop: spacing.small },
});
