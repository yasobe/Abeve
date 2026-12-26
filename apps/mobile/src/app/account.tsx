import { useRouter } from 'expo-router';
import { AccountScreen } from '@/account-screen';
import { saveTextFile } from '@/lib/platform';
import { services } from '@/lib/services';
import { useSession } from '@/session';

export default function AccountRoute() {
  const router = useRouter();
  const session = useSession();
  // The layout already sent a person who is not signed in to the sign-in screen.
  if (session.status !== 'ready' || session.user === null) return null;
  return (
    <AccountScreen
      auth={services.auth}
      email={session.user.email}
      notifications={services.notifications}
      onBack={() => {
        router.dismissTo('/');
      }}
      saveTextFile={saveTextFile}
    />
  );
}
