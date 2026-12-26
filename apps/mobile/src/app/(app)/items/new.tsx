import { randomUUID } from 'expo-crypto';
import { useRouter } from 'expo-router';
import { services } from '@/lib/services';
import { storage } from '@/lib/storage';
import { NewItemScreen } from '@/new-item-screen';
import { useSession } from '@/session';

export default function NewItemRoute() {
  const router = useRouter();
  const { user } = useSession();
  // The layout already sent a guest to sign-in.
  if (user === null) return null;
  return (
    <NewItemScreen
      newId={randomUUID}
      onClose={() => {
        // Opened from a direct link, there is nothing to go back to.
        router.dismissTo('/');
      }}
      repository={services.items}
      storage={storage}
      userId={user.id}
    />
  );
}
