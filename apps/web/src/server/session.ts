import 'server-only';
import { createServerClient, type CookieMethodsServer } from '@supabase/ssr';
import { createSupabaseAuthService, type AuthService, type Database } from '@repo/shared';
import type { SupabaseClient } from '@supabase/supabase-js';
import { cookies } from 'next/headers';
import { config } from '@/env';

/** A connection with the session of one visitor. The tokens are in cookies that page scripts cannot read. */
export function createSessionClient(
  { url, publishableKey }: { url: string; publishableKey: string },
  cookieMethods: CookieMethodsServer,
): SupabaseClient<Database> {
  return createServerClient<Database>(url, publishableKey, {
    cookies: cookieMethods,
    cookieOptions: { httpOnly: true, sameSite: 'lax', secure: config.appEnv !== 'development' },
  });
}

/** `null` when no server is configured. */
export async function getSessionClient(): Promise<SupabaseClient<Database> | null> {
  if (config.supabase === null) return null;
  const store = await cookies();
  return createSessionClient(config.supabase, {
    getAll: () => store.getAll(),
    setAll: (changed) => {
      try {
        for (const { name, value, options } of changed) store.set(name, value, options);
      } catch {
        // Next.js allows writing cookies in actions, not while a page is drawn. proxy.ts renews them.
      }
    },
  });
}

export function authOf(client: SupabaseClient<Database>): AuthService {
  return createSupabaseAuthService(client, {
    // The website is for admins, who sign in with a code from their mailbox.
    openSignInPage: () => Promise.reject(new Error('Not available on the website')),
    returnTo: '',
  });
}

/** True if there is a session cookie. It does not prove who the person is: ask the database for that. */
export async function hasSession(client: SupabaseClient<Database>): Promise<boolean> {
  return (await client.auth.getSession()).data.session !== null;
}
