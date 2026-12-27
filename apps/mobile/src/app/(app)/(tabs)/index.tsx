import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { ItemListScreen } from '@/item-list-screen';
import { config } from '@/lib/env';
import { services } from '@/lib/services';
import { storage } from '@/lib/storage';
import { useSession } from '@/session';

export default function ItemsRoute() {
  const router = useRouter();
  const { user } = useSession();
  const [visit, setVisit] = useState(0);
  // The screen stays open behind others, and an item may have been added there.
  useFocusEffect(
    useCallback(() => {
      setVisit((count) => count + 1);
    }, []),
  );
  // The layout already sent a guest to sign-in.
  if (user === null) return null;
  return (
    <ItemListScreen
      isSampleData={config.supabase === null}
      onNew={() => {
        router.push('/items/new');
      }}
      repository={services.items}
      storage={storage}
      userId={user.id}
      visit={visit}
    />
  );
}
