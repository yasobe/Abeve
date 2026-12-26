import { safeReturnPath } from '@repo/shared';
import { Redirect, useLocalSearchParams } from 'expo-router';
import { usePreferences } from '@/preferences';
import { WelcomeScreen } from '@/welcome-screen';

export default function WelcomeRoute() {
  const { preferences, set } = usePreferences();
  const { next } = useLocalSearchParams();
  // A guest continues from there to sign-in, with the same address.
  if (preferences.welcomeSeen) return <Redirect href={safeReturnPath(next)} />;
  return (
    <WelcomeScreen
      onDone={() => {
        set({ welcomeSeen: true });
      }}
    />
  );
}
