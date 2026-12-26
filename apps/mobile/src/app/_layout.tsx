import { directionOf } from '@repo/shared';
import { Loading, Message, spacing, useTheme } from '@repo/ui/native';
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
import { ConnectionProvider, OfflineBanner } from '@/connection';
import {
  appVersion,
  applyLocale,
  applyTheme,
  onAppActive,
  onConnectionChange,
  updaterFor,
} from '@/lib/platform';
import { preferences } from '@/lib/preferences-store';
import { services } from '@/lib/services';
import { forgetDraftsOfGuests } from '@/lib/storage';
import { PreferencesProvider, usePreferences } from '@/preferences';
import { SessionProvider, useSession } from '@/session';

function Screens() {
  const session = useSession();
  const { t, locale } = usePreferences();
  const { colors, direction, scheme } = useTheme();
  useAccountLocale(services.settings, session.user?.id ?? null);

  return (
    <LocaleProvider direction={directionOf(locale)}>
      <StatusBar style={scheme === 'dark' ? 'light' : 'dark'} />
      <SafeAreaView style={[styles.app, { backgroundColor: colors.background, direction }]}>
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
          {session.status === 'loading' ? (
            <Loading label={t('status.loading')} />
          ) : (
            <Stack
              screenOptions={{
                contentStyle: { backgroundColor: colors.background },
                headerShown: false,
              }}
            />
          )}
        </AppGate>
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
          onGuest={forgetDraftsOfGuests}
          setActive={services.setActive}
        >
          <Screens />
        </SessionProvider>
      </ConnectionProvider>
    </PreferencesProvider>
  );
}

const styles = StyleSheet.create({
  app: { flex: 1 },
  banner: { paddingHorizontal: spacing.medium },
});
