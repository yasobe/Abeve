import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
// Imported first on purpose: a bad environment stops the app at startup.
import '@/lib/env';

export default function RootLayout() {
  return (
    <>
      <StatusBar style="dark" />
      <Stack screenOptions={{ headerShown: false }} />
    </>
  );
}
