import { config } from '@/lib/env';
import { services } from '@/lib/services';
import { SignInScreen } from '@/sign-in-screen';

export default function SignInRoute() {
  return (
    <SignInScreen
      auth={services.auth}
      flags={services.flags}
      isSampleData={config.supabase === null}
    />
  );
}
