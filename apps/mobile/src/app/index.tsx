import { ItemListScreen } from '@/item-list-screen';
import { config } from '@/lib/env';
import { itemRepository } from '@/lib/item-repository';

export default function HomeRoute() {
  return <ItemListScreen repository={itemRepository} isSampleData={config.supabase === null} />;
}
