import {
  LOCALE_NAMES,
  LOCALES,
  THEMES,
  type AuthService,
  type NotificationService,
  type PlainMessageKey,
  type PushAccess,
  type SignedInUser,
  type UserSettings,
  type UserSettingsRepository,
} from '@repo/shared';
import {
  AppText,
  Button,
  Choice,
  ConfirmDialog,
  ErrorState,
  Line,
  Loading,
  Message,
  spacing,
  Toggle,
} from '@repo/ui/native';
import { useState, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { useAppLock, useWhenShown } from './app-lock';
import { AppLockSettings } from './app-lock-settings';
import type { TextStorage } from './lib/chunked-storage';
import { LegalLinks } from './legal-screen';
import { usageRefusalKey, type UsageConsent } from './lib/usage-consent';
import { Page } from './page';
import { usePreferences, useTranslate } from './preferences';
import { useAccountSettings } from './use-account-settings';
import { useAction } from './use-action';
import { itemDraftKey } from './use-draft';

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

interface SettingsScreenProps extends Omit<AccountSettingsProps, 'userId'>, AccountProps {
  /** `null` in the version people get from a store. */
  onDesign: (() => void) | null;
}

export function SettingsScreen(props: SettingsScreenProps) {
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
      <AppLockSettings />
      <Account
        auth={props.auth}
        saveTextFile={props.saveTextFile}
        storage={props.storage}
        user={props.user}
      />
      <LegalLinks />
      {props.onDesign !== null && (
        <Button kind="quiet" label={t('design.title')} onPress={props.onDesign} />
      )}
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
  const { data, status, retry, problems, change } = useAccountSettings(settings, userId);
  const [push, setPush] = useState<PushAccess['status'] | null>(null);
  const { isBusy, problem: pushProblem, run } = useAction();

  const changeNotifications = (changes: Partial<UserSettings>) => {
    change('notifications', changes, () => settings.update(changes));
  };
  const problemIn = (problem: PlainMessageKey | null | undefined) =>
    problem && <Message kind="problem">{t(problem)}</Message>;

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
        {data !== undefined && (
          <>
            <Toggle
              label={t('settings.push')}
              onChange={(pushEnabled) => {
                changeNotifications({ pushEnabled });
              }}
              value={data.pushEnabled}
            />
            <Line />
            <Toggle
              label={t('settings.email')}
              onChange={(emailEnabled) => {
                changeNotifications({ emailEnabled });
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
              void run(async () => {
                setPush(await notifications.register({ ask: true }));
              });
            }}
          />
        )}
        {problemIn(problems.notifications ?? pushProblem)}
      </Section>
      {data !== undefined && (
        <Section>
          <AppText kind="heading">{t('settings.privacy')}</AppText>
          <Toggle
            label={t('settings.usage')}
            onChange={(isAgreed) => {
              change('privacy', { usageConsent: isAgreed }, () =>
                usageConsent.change(userId, isAgreed),
              );
            }}
            value={data.usageConsent}
          />
          <AppText color="textMuted" kind="small">
            {t('settings.usageNote')}
          </AppText>
          {problemIn(problems.privacy)}
        </Section>
      )}
    </>
  );
}

function Account({ auth, user, storage, saveTextFile }: AccountProps) {
  const t = useTranslate();
  const lock = useAppLock();
  const whenShown = useWhenShown();
  const [isDeleting, setIsDeleting] = useState(false);
  const { isBusy, problem, setProblem, run } = useAction();

  /** The next person on this device must not see what this one typed. */
  const leave = (action: () => Promise<void>) =>
    void run(async () => {
      await action();
      await storage.removeItem(itemDraftKey(user.id));
      await lock?.forget();
    });
  const exportData = async () => {
    const data = JSON.stringify(await auth.exportData(), null, 2);
    await whenShown();
    await saveTextFile('my-data.json', data);
  };

  return (
    <Section>
      <AppText kind="heading">{t('settings.account')}</AppText>
      <AppText>{user.email}</AppText>
      {problem !== null && !isDeleting && <Message kind="problem">{t(problem)}</Message>}
      <View>
        <Button
          disabled={isBusy}
          kind="quiet"
          label={t('settings.export')}
          onPress={() => void run(exportData)}
        />
        <Line />
        <Button
          disabled={isBusy}
          kind="quiet"
          label={t('action.signOut')}
          onPress={() => {
            leave(() => auth.signOut());
          }}
        />
        <Line />
        <Button
          disabled={isBusy}
          kind="quiet"
          label={t('settings.signOutEverywhere')}
          onPress={() => {
            leave(() => auth.signOutEverywhere());
          }}
        />
        <Line />
        <Button
          disabled={isBusy}
          kind="quiet"
          label={t('settings.delete')}
          onPress={() => {
            setProblem(null);
            setIsDeleting(true);
          }}
        />
      </View>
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
  section: { gap: spacing.small, paddingTop: spacing.small },
});
