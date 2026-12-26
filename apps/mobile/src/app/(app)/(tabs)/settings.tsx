import { saveTextFile } from '@/lib/platform';
import { services, usageConsent } from '@/lib/services';
import { storage } from '@/lib/storage';
import { useSession } from '@/session';
import { SettingsScreen } from '@/settings-screen';

export default function SettingsRoute() {
  const { user } = useSession();
  // The layout already sent a guest to sign-in.
  if (user === null) return null;
  return (
    <SettingsScreen
      auth={services.auth}
      notifications={services.notifications}
      saveTextFile={saveTextFile}
      settings={services.settings}
      storage={storage}
      usageConsent={usageConsent}
      user={user}
    />
  );
}
