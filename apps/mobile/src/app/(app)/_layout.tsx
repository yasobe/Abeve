import { useTheme } from '@repo/ui/native';
import { Redirect, Stack, usePathname } from 'expo-router';
import { useState } from 'react';
import { usePreferences } from '@/preferences';
import { useSession } from '@/session';

/**
 * Every screen inside this folder is closed to guests. A direct link to one leads to the
 * introduction and to sign-in, and from there back to the same screen.
 */
export default function ClosedLayout() {
  const { preferences } = usePreferences();
  const { user } = useSession();
  const { colors } = useTheme();
  const pathname = usePathname();
  // Someone who signs out goes to a plain sign-in: the next person may be someone else.
  const [startedSignedIn] = useState(user !== null);
  const params = startedSignedIn || pathname === '/' ? {} : { next: pathname };

  if (!preferences.welcomeSeen) return <Redirect href={{ pathname: '/welcome', params }} />;
  if (user === null) return <Redirect href={{ pathname: '/sign-in', params }} />;
  return (
    <Stack
      screenOptions={{
        contentStyle: { backgroundColor: colors.background },
        headerShown: false,
      }}
    />
  );
}
