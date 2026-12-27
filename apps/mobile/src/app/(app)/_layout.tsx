import { useReducedMotion, useTheme } from '@repo/ui/native';
import { Redirect, Stack, usePathname } from 'expo-router';
import { useState } from 'react';
import { onAppActive } from '@/lib/platform';
import { usageConsent } from '@/lib/services';
import { usePreferences } from '@/preferences';
import { useSession } from '@/session';
import { useUsage } from '@/use-usage';

/**
 * Every screen inside this folder is closed to guests. A direct link to one leads to the
 * introduction and to sign-in, and from there back to the same screen.
 */
export default function ClosedLayout() {
  const { preferences } = usePreferences();
  const { user } = useSession();
  const { colors } = useTheme();
  const isReduced = useReducedMotion();
  const pathname = usePathname();
  useUsage(usageConsent, onAppActive, user?.id ?? null, pathname);
  // Someone who signs out goes to a plain sign-in: the next person may be someone else.
  const [startedSignedIn] = useState(user !== null);
  const params = startedSignedIn || pathname === '/' ? {} : { next: pathname };

  if (!preferences.welcomeSeen) return <Redirect href={{ pathname: '/welcome', params }} />;
  if (user === null) return <Redirect href={{ pathname: '/sign-in', params }} />;
  return (
    <Stack
      screenOptions={{
        animation: isReduced ? 'none' : 'default',
        contentStyle: { backgroundColor: colors.content },
        headerShown: false,
      }}
    />
  );
}
