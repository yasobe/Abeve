import { directionOf } from '@repo/shared';
import { Loading, Message, spacing, useReducedMotion, useTheme } from '@repo/ui/native';
import { QueryClientProvider } from '@tanstack/react-query';
import { LocaleProvider, Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
// Imported first on purpose: a bad environment stops the app at startup.
import { config } from '@/lib/env';
// Before the screens, so a problem in one of them is also reported.
import '@/lib/telemetry';
import { AppGate } from '@/app-gate';
import { useAccountLocale } from '@/account-locale';
import { AppLockProvider } from '@/app-lock';
import { ConnectionProvider, OfflineBanner } from '@/connection';
import { deviceLock } from '@/lib/device-lock';
import {
  appVersion,
  applyLocale,
  applyTheme,
  onAppActive,
  onConnectionChange,
  updaterFor,
} from '@/lib/platform';
import { preferences } from '@/lib/preferences-store';
import { forgetPerson, keptData, services, setActive } from '@/lib/services';
import { storage } from '@/lib/storage';
import { PreferencesProvider, usePreferences } from '@/preferences';
import { SessionProvider, useSession } from '@/session';

function Screens() {
  const session = useSession();
  const { t, locale } = usePreferences();
  const { colors, direction, scheme } = useTheme();
  const isReduced = useReducedMotion();
  useAccountLocale(services.settings, session.user?.id ?? null);

  return (
    <LocaleProvider direction={directionOf(locale)}>
      <StatusBar style={scheme === 'dark' ? 'light' : 'dark'} />
      <SafeAreaView
        edges={['top', 'left', 'right']}
        style={[styles.app, { backgroundColor: colors.background, direction }]}
      >
        <View style={styles.banner}>
          {config.appEnv === 'demo' && <Message>{t('demo.banner')}</Message>}
          <OfflineBanner />
        </View>
        <AppGate
          loadStatus={services.loadAppStatus}
          onAppActive={onAppActive}
          updaterFor={updaterFor}
          version={appVersion}
        >
          <AppLockProvider
            auth={services.auth}
            device={deviceLock}
            storage={storage}
            userId={session.user?.id ?? null}
          >
            {session.status === 'loading' ? (
              <Loading label={t('status.loading')} />
            ) : (
              <Stack
                screenOptions={{
                  animation: isReduced ? 'none' : 'default',
                  contentStyle: { backgroundColor: colors.content },
                  headerShown: false,
                }}
              />
            )}
          </AppLockProvider>
        </AppGate>
        <SafeAreaView edges={['bottom']} style={{ backgroundColor: colors.content }} />
      </SafeAreaView>
    </LocaleProvider>
  );
}

export default function RootLayout() {
  return (
    <PreferencesProvider applyLocale={applyLocale} applyTheme={applyTheme} store={preferences}>
      <ConnectionProvider onConnectionChange={onConnectionChange}>
        <SessionProvider
          auth={services.auth}
          notifications={services.notifications}
          onAppActive={onAppActive}
          onGuest={forgetPerson}
          onUser={keptData.open}
          setActive={setActive}
        >
          <QueryClientProvider client={keptData.client}>
            <Screens />
          </QueryClientProvider>
        </SessionProvider>
      </ConnectionProvider>
    </PreferencesProvider>
  );
}

const styles = StyleSheet.create({
  app: { flex: 1 },
  banner: { paddingHorizontal: spacing.page },
});
