import {
  LOCALE_NAMES,
  LOCALES,
  THEMES,
  type AuthService,
  type NotificationService,
  type PushAccess,
  type SignedInUser,
  type UserSettings,
  type UserSettingsRepository,
} from '@repo/shared';
import {
  AppText,
  Button,
  ConfirmDialog,
  ErrorState,
  Loading,
  Message,
  spacing,
} from '@repo/ui/native';
import { useCallback, useState, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { Choice, Toggle } from './choices';
import type { TextStorage } from './lib/chunked-storage';
import { LegalLinks } from './legal-screen';
import { usageRefusalKey, type UsageConsent } from './lib/usage-consent';
import { Page } from './page';
import { usePreferences, useTranslate } from './preferences';
import { useAction } from './use-action';
import { itemDraftKey } from './use-draft';
import { useLoad } from './use-load';

interface AccountSettingsProps {
  userId: string;
  settings: UserSettingsRepository;
  /** `null` in a browser, and without a server. */
  notifications: NotificationService | null;
  usageConsent: UsageConsent;
}

interface AccountProps {
  auth: AuthService;
  user: SignedInUser;
  storage: TextStorage;
  saveTextFile: (name: string, text: string) => Promise<void>;
}

export function SettingsScreen(props: Omit<AccountSettingsProps, 'userId'> & AccountProps) {
  const t = useTranslate();
  return (
    <Page title={t('settings.title')}>
      <Display />
      <AccountSettings
        notifications={props.notifications}
        settings={props.settings}
        usageConsent={props.usageConsent}
        userId={props.user.id}
      />
      <Account
        auth={props.auth}
        saveTextFile={props.saveTextFile}
        storage={props.storage}
        user={props.user}
      />
      <LegalLinks />
    </Page>
  );
}

function Section({ children }: { children: ReactNode }) {
  return <View style={styles.section}>{children}</View>;
}

function Display() {
  const { t, locale, preferences, set } = usePreferences();
  return (
    <>
      <Choice
        label={t('settings.language')}
        onChange={(chosen) => {
          set({ locale: chosen });
        }}
        options={LOCALES.map((value) => ({ value, label: LOCALE_NAMES[value] }))}
        value={locale}
      />
      <Choice
        label={t('settings.theme')}
        onChange={(theme) => {
          set({ theme });
        }}
        options={THEMES.map((value) => ({ value, label: t(`settings.theme.${value}`) }))}
        value={preferences.theme}
      />
    </>
  );
}

/** What is kept with the account, and not on this device: notifications and privacy. */
function AccountSettings({ userId, settings, notifications, usageConsent }: AccountSettingsProps) {
  const t = useTranslate();
  const load = useCallback(() => settings.get(), [settings]);
  const { data, status, retry, setData } = useLoad(load);
  const [push, setPush] = useState<PushAccess['status'] | null>(null);
  const { isBusy, problem, run } = useAction();

  const [failedIn, setFailedIn] = useState<'notifications' | 'privacy'>('notifications');
  const save = (part: typeof failedIn, action: () => Promise<UserSettings>) => {
    setFailedIn(part);
    void run(async () => {
      setData(await action());
    });
  };
  const change = (changes: Partial<UserSettings>) => {
    save('notifications', () => settings.update(changes));
  };
  const problemIn = (part: typeof failedIn) =>
    problem !== null && failedIn === part && <Message kind="problem">{t(problem)}</Message>;

  return (
    <>
      <Section>
        <AppText kind="heading">{t('settings.notifications')}</AppText>
        {status === 'loading' && <Loading label={t('status.loading')} />}
        {status === 'failed' && (
          <ErrorState
            onRetry={retry}
            retryLabel={t('action.retry')}
            text={t('status.loadFailed')}
          />
        )}
        {data !== null && (
          <>
            <Toggle
              disabled={isBusy}
              label={t('settings.push')}
              onChange={(pushEnabled) => {
                change({ pushEnabled });
              }}
              value={data.pushEnabled}
            />
            <Toggle
              disabled={isBusy}
              label={t('settings.email')}
              onChange={(emailEnabled) => {
                change({ emailEnabled });
              }}
              value={data.emailEnabled}
            />
            <AppText color="textMuted" kind="small">
              {t('settings.emailNote')}
            </AppText>
          </>
        )}
        {push !== null && <Message>{t(`settings.push.${push}`)}</Message>}
        {notifications !== null && push !== 'on' && (
          <Button
            disabled={isBusy}
            label={t('settings.pushEnable')}
            onPress={() => {
              setFailedIn('notifications');
              void run(async () => {
                setPush(await notifications.register({ ask: true }));
              });
            }}
          />
        )}
        {problemIn('notifications')}
      </Section>
      {data !== null && (
        <Section>
          <AppText kind="heading">{t('settings.privacy')}</AppText>
          <Toggle
            disabled={isBusy}
            label={t('settings.usage')}
            onChange={(isAgreed) => {
              save('privacy', () => usageConsent.change(userId, isAgreed));
            }}
            value={data.usageConsent}
          />
          <AppText color="textMuted" kind="small">
            {t('settings.usageNote')}
          </AppText>
          {problemIn('privacy')}
        </Section>
      )}
    </>
  );
}

function Account({ auth, user, storage, saveTextFile }: AccountProps) {
  const t = useTranslate();
  const [isDeleting, setIsDeleting] = useState(false);
  const { isBusy, problem, setProblem, run } = useAction();

  /** The next person on this device must not see what this one typed. */
  const leave = (action: () => Promise<void>) =>
    void run(async () => {
      await action();
      await storage.removeItem(itemDraftKey(user.id));
    });
  const exportData = async () => {
    await saveTextFile('my-data.json', JSON.stringify(await auth.exportData(), null, 2));
  };

  return (
    <Section>
      <AppText kind="heading">{t('settings.account')}</AppText>
      <AppText>{user.email}</AppText>
      {problem !== null && !isDeleting && <Message kind="problem">{t(problem)}</Message>}
      <Button disabled={isBusy} label={t('settings.export')} onPress={() => void run(exportData)} />
      <Button
        disabled={isBusy}
        label={t('action.signOut')}
        onPress={() => {
          leave(() => auth.signOut());
        }}
      />
      <Button
        disabled={isBusy}
        label={t('settings.signOutEverywhere')}
        onPress={() => {
          leave(() => auth.signOutEverywhere());
        }}
      />
      <Button
        disabled={isBusy}
        label={t('settings.delete')}
        onPress={() => {
          setProblem(null);
          setIsDeleting(true);
        }}
      />
      <ConfirmDialog
        cancelLabel={t('action.cancel')}
        confirmLabel={t('settings.deleteConfirm')}
        isBusy={isBusy}
        isOpen={isDeleting}
        onCancel={() => {
          setProblem(null);
          setIsDeleting(false);
        }}
        onConfirm={() => {
          leave(async () => {
            await auth.deleteAccount();
            await storage.removeItem(usageRefusalKey(user.id));
          });
        }}
        problem={problem === null ? null : t(problem)}
        text={t('settings.deleteText', { email: user.email })}
        title={t('settings.delete')}
      />
    </Section>
  );
}

const styles = StyleSheet.create({
  section: { gap: spacing.small },
});
