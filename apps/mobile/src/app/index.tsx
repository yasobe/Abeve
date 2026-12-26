import { useRouter } from 'expo-router';
import { ItemListScreen } from '@/item-list-screen';
import { config } from '@/lib/env';
import { services } from '@/lib/services';

export default function HomeRoute() {
  const router = useRouter();
  return (
    <ItemListScreen
      isSampleData={config.supabase === null}
      onOpenAccount={() => {
        router.push('/account');
      }}
      repository={services.items}
    />
  );
}
