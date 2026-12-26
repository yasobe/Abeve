import { createClient, type SupportedStorage } from '@supabase/supabase-js';
import type { AuthService } from './auth';
import { loadAppStatus, type AppStatus } from './app-status';
import { createItemRepository } from './create-item-repository';
import type { Database } from './database.types';
import type { AppConfig } from './env';
import { createFeatureFlags, loadTelemetrySwitches, type FeatureFlags } from './feature-flags';
import type { ItemRepository } from './item-repository';
import { createSupabaseFileStore, type FileStore } from './files';
import { createMemoryAuthService } from './memory-auth-service';
import {
  createNotificationService,
  type NotificationService,
  type PushPlatform,
} from './notifications';
import { createSupabaseAuthService, type SignInPage } from './supabase-auth-service';
import type { TelemetrySwitches } from './telemetry';
import {
  createMemoryUserSettings,
  createSupabaseUserSettings,
  type UserSettingsRepository,
} from './user-settings';

export interface Services {
  auth: AuthService;
  items: ItemRepository;
  settings: UserSettingsRepository;
  flags: FeatureFlags;
  loadTelemetrySwitches: () => Promise<TelemetrySwitches>;
  /** Fails without an answer. */
  loadAppStatus: () => Promise<AppStatus>;
  /** `null` without a server. */
  files: FileStore | null;
  /** `null` without a server, and in a browser. */
  notifications: NotificationService | null;
  /** On a phone: refresh the session only while the app is on the screen. */
  setActive: (isActive: boolean) => void;
}

export interface Platform extends SignInPage {
  /** Where the session is kept. Left out in a browser, which has its own storage. */
  sessionStorage?: SupportedStorage;
  /** True in a browser: the person comes back from Google or Apple to a page of the app. */
  returnsToPage: boolean;
  push?: PushPlatform;
}

/** Everything an app needs from the server, over one connection and one session. */
export function createServices(config: AppConfig, platform: Platform): Services {
  if (config.supabase === null) {
    return {
      auth: createMemoryAuthService({ signedInAs: 'sample@example.com' }),
      items: createItemRepository(null),
      settings: createMemoryUserSettings(),
      flags: createFeatureFlags(null),
      loadTelemetrySwitches: () => loadTelemetrySwitches(null),
      loadAppStatus: () => loadAppStatus(null),
      files: null,
      notifications: null,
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
    settings: createSupabaseUserSettings(client),
    flags: createFeatureFlags(client),
    loadTelemetrySwitches: () => loadTelemetrySwitches(client),
    loadAppStatus: () => loadAppStatus(client),
    files: createSupabaseFileStore(client),
    notifications: platform.push ? createNotificationService(client, platform.push) : null,
    setActive: (isActive) => {
      void (isActive ? client.auth.startAutoRefresh() : client.auth.stopAutoRefresh());
    },
  };
}
