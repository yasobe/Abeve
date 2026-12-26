import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { ActivityIndicator } from 'react-native';
// Imported first on purpose: a bad environment stops the app at startup.
import '@/lib/env';
import { onAppActive } from '@/lib/platform';
import { services } from '@/lib/services';
import { SessionProvider, useSession } from '@/session';

function Screens() {
  const session = useSession();
  if (session.status === 'loading') return <ActivityIndicator accessibilityLabel="טוען" />;
  const isSignedIn = session.user !== null;
  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Protected guard={isSignedIn}>
        <Stack.Screen name="index" />
        <Stack.Screen name="account" />
      </Stack.Protected>
      <Stack.Protected guard={!isSignedIn}>
        <Stack.Screen name="sign-in" />
      </Stack.Protected>
    </Stack>
  );
}

export default function RootLayout() {
  return (
    <SessionProvider
      auth={services.auth}
      onAppActive={onAppActive}
      notifications={services.notifications}
      setActive={services.setActive}
    >
      <StatusBar style="dark" />
      <Screens />
    </SessionProvider>
  );
}
