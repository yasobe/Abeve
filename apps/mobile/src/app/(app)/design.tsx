import { Redirect, useRouter } from 'expo-router';
import { DesignScreen } from '@/design-screen';
import { config } from '@/lib/env';

/** For whoever builds the app. The version people get from a store does not have it. */
export default function DesignRoute() {
  const router = useRouter();
  if (config.appEnv === 'production') return <Redirect href="/" />;
  return (
    <DesignScreen
      onClose={() => {
        router.dismissTo('/settings');
      }}
    />
  );
}
