import { createClient, type SupportedStorage } from '@supabase/supabase-js';
import type { AuthService } from './auth';
import { createItemRepository } from './create-item-repository';
import type { Database } from './database.types';
import type { AppConfig } from './env';
import { createFeatureFlags, type FeatureFlags } from './feature-flags';
import type { ItemRepository } from './item-repository';
import { createMemoryAuthService } from './memory-auth-service';
import { createSupabaseAuthService, type SignInPage } from './supabase-auth-service';

export interface Services {
  auth: AuthService;
  items: ItemRepository;
  flags: FeatureFlags;
  /** On a phone: refresh the session only while the app is on the screen. */
  setActive: (isActive: boolean) => void;
}

export interface Platform extends SignInPage {
  /** Where the session is kept. Left out in a browser, which has its own storage. */
  sessionStorage?: SupportedStorage;
  /** True in a browser: the person comes back from Google or Apple to a page of the app. */
  returnsToPage: boolean;
}

/** Everything an app needs from the server, over one connection and one session. */
export function createServices(config: AppConfig, platform: Platform): Services {
  if (config.supabase === null) {
    return {
      auth: createMemoryAuthService({ signedInAs: 'sample@example.com' }),
      items: createItemRepository(null),
      flags: createFeatureFlags(null),
      setActive: () => undefined,
    };
  }
  const { url, publishableKey } = config.supabase;
  const client = createClient<Database>(url, publishableKey, {
    auth: {
      flowType: 'pkce',
      detectSessionInUrl: platform.returnsToPage,
      ...(platform.sessionStorage && { storage: platform.sessionStorage }),
    },
  });
  return {
    auth: createSupabaseAuthService(client, platform),
    items: createItemRepository(client),
    flags: createFeatureFlags(client),
    setActive: (isActive) => {
      void (isActive ? client.auth.startAutoRefresh() : client.auth.stopAutoRefresh());
    },
  };
}
