import { safeReturnPath } from '@repo/shared';
import { Redirect, useLocalSearchParams } from 'expo-router';
import { config } from '@/lib/env';
import { services } from '@/lib/services';
import { storage } from '@/lib/storage';
import { usePreferences } from '@/preferences';
import { useSession } from '@/session';
import { SignInScreen } from '@/sign-in-screen';

export default function SignInRoute() {
  const { user } = useSession();
  const { preferences } = usePreferences();
  const next = safeReturnPath(useLocalSearchParams()['next']);
  // The closed screen itself opens the introduction, for whoever did not see it.
  if (user !== null || !preferences.welcomeSeen) return <Redirect href={next} />;
  return (
    <SignInScreen
      auth={services.auth}
      flags={services.flags}
      isSampleData={config.supabase === null}
      storage={storage}
    />
  );
}
