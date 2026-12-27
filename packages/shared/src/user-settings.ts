import type { SupabaseClient } from '@supabase/supabase-js';
import { z } from 'zod';
import type { Database } from './database.types';
import { DEFAULT_LOCALE, localeSchema } from './i18n';

export const userSettingsSchema = z.object({
  /** The language of messages that the server sends. */
  locale: localeSchema,
  pushEnabled: z.boolean(),
  emailEnabled: z.boolean(),
  /** The person agreed that we measure how they use the app. Off until they say yes. */
  usageConsent: z.boolean(),
});
export type UserSettings = z.infer<typeof userSettingsSchema>;

/** The settings of the signed-in person, which the server also reads before it sends anything. */
export interface UserSettingsRepository {
  get(): Promise<UserSettings>;
  update(changes: Partial<UserSettings>): Promise<UserSettings>;
}

/** LOCAL SUBSTITUTE: used only in development, until a Supabase project is configured. */
export function createMemoryUserSettings(): UserSettingsRepository {
  let settings: UserSettings = {
    locale: DEFAULT_LOCALE,
    pushEnabled: true,
    emailEnabled: true,
    usageConsent: false,
  };
  return {
    get: () => Promise.resolve(settings),
    update: (changes) => {
      settings = { ...settings, ...changes };
      return Promise.resolve(settings);
    },
  };
}

const COLUMNS = 'locale, push_enabled, email_enabled, usage_consent';

const rowSchema = z
  .object({
    locale: z.string(),
    push_enabled: z.boolean(),
    email_enabled: z.boolean(),
    usage_consent: z.boolean(),
  })
  .transform((row) => ({
    locale: row.locale,
    pushEnabled: row.push_enabled,
    emailEnabled: row.email_enabled,
    usageConsent: row.usage_consent,
  }))
  .pipe(userSettingsSchema);

export function createSupabaseUserSettings(
  client: SupabaseClient<Database>,
): UserSettingsRepository {
  return {
    // Row Level Security leaves exactly one row: the one of the signed-in person.
    get: async () => {
      const { data, error } = await client.from('user_settings').select(COLUMNS).single();
      if (error) throw new Error('Could not load the settings', { cause: error });
      return rowSchema.parse(data);
    },
    update: async ({ locale, pushEnabled, emailEnabled, usageConsent }) => {
      if (locale !== undefined) {
        // The mail with the sign-in code reads the language from here. First, because the caller
        // compares only the table, and tries again when that one is still different.
        const { error } = await client.auth.updateUser({ data: { locale } });
        if (error) throw new Error('Could not save the language', { cause: error });
      }
      const { data: auth } = await client.auth.getSession();
      const { data, error } = await client
        .from('user_settings')
        .update({
          ...(locale !== undefined && { locale }),
          ...(pushEnabled !== undefined && { push_enabled: pushEnabled }),
          ...(emailEnabled !== undefined && { email_enabled: emailEnabled }),
          ...(usageConsent !== undefined && { usage_consent: usageConsent }),
        })
        .eq('user_id', auth.session?.user.id ?? '')
        .select(COLUMNS)
        .single();
      if (error) throw new Error('Could not save the settings', { cause: error });
      return rowSchema.parse(data);
    },
  };
}
