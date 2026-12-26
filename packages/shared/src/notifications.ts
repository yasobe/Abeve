import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from './database.types';

/** `blocked`: the person said no, and only the settings of the phone can change that. */
export type PushAccess =
  { status: 'on'; token: string } | { status: 'blocked' } | { status: 'unavailable' };

/** What only a phone can do. A browser leaves it out. */
export interface PushPlatform {
  os: 'ios' | 'android';
  /** With `ask: false` it never shows a question, and only reports what was already decided. */
  getAccess: (options: { ask: boolean }) => Promise<PushAccess>;
  /** A random id of this installation. */
  getInstallationId: () => Promise<string>;
}

export interface NotificationService {
  /** Tells the server where to send. Call it with `ask: false` after every sign-in. */
  register: (options: { ask: boolean }) => Promise<PushAccess['status']>;
}

export function createNotificationService(
  client: SupabaseClient<Database>,
  platform: PushPlatform,
): NotificationService {
  return {
    register: async (options) => {
      const access = await platform.getAccess(options);
      if (access.status !== 'on') return access.status;
      // The address moves to this account, and works only while this session is open.
      const { error } = await client.rpc('register_device', {
        device_installation_id: await platform.getInstallationId(),
        device_platform: platform.os,
        device_push_token: access.token,
      });
      if (error) throw new Error('Could not register for notifications', { cause: error });
      return 'on';
    },
  };
}
