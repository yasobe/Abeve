import {
  isAuthError,
  isAuthRetryableFetchError,
  type SupabaseClient,
  type User,
} from '@supabase/supabase-js';
import { z } from 'zod';
import {
  accountExportSchema,
  AuthProblemError,
  captchaTokenSchema,
  emailSchema,
  signInCodeSchema,
  type AuthProblem,
  type AuthService,
  type SignedInUser,
} from './auth';
import type { Database } from './database.types';

/** What only the platform can do: open the sign-in page of Google or Apple, and get back. */
export interface SignInPage {
  /** Returns the address the person came back to, or null if they changed their mind. */
  openSignInPage(url: string, returnTo: string): Promise<string | null>;
  returnTo: string;
}

function problemOf(error: unknown): AuthProblem {
  const status = isAuthError(error) ? error.status : undefined;
  const code = isAuthError(error) ? error.code : undefined;
  if (status === 429) return 'too_many_attempts';
  if (code === 'user_banned') return 'blocked';
  if (code === 'otp_expired' || code === 'invalid_credentials') return 'wrong_code';
  const isOffline =
    (isAuthError(error) && error.name === 'AuthRetryableFetchError' && !status) ||
    (error instanceof Error && /fetch|network/i.test(error.message) && !status);
  return isOffline ? 'offline' : 'unknown';
}

/** Keeps the original error as the cause, for the log. It never contains the code or a token. */
function throwIf(error: unknown): void {
  if (error) throw new AuthProblemError(problemOf(error), { cause: error });
}

const toUser = (user: User | undefined): SignedInUser | null =>
  user === undefined ? null : { id: user.id, email: user.email ?? '' };

const storedSessionSchema = z.object({ user: z.object({ id: z.uuid(), email: z.string() }) });

/** `readSession` returns the session exactly as the client keeps it on this device. */
export function createSupabaseAuthService(
  client: SupabaseClient<Database>,
  page: SignInPage,
  readSession: () => Promise<string | null> = () => Promise.resolve(null),
): AuthService {
  const { auth } = client;

  return {
    // Read from this device, only to choose a screen. The database checks the token on every request.
    currentUser: async () => {
      const { data, error } = await auth.getSession();
      // Not signed out: the session is still here, and the client tries again by itself.
      if (isAuthRetryableFetchError(error)) throw new AuthProblemError('offline', { cause: error });
      return toUser(data.session?.user);
    },
    rememberedUser: async () => {
      try {
        const { user } = storedSessionSchema.parse(JSON.parse((await readSession()) ?? 'null'));
        return { id: user.id, email: user.email };
      } catch {
        return null;
      }
    },
    checkSession: async () => {
      if ((await auth.getSession()).data.session === null) return;
      const { error } = await auth.getUser();
      // The server answered that the session or the user is gone. Without an answer, nothing changes.
      if (
        error &&
        (error.status === 401 || error.status === 403 || error.name === 'AuthSessionMissingError')
      ) {
        await auth.signOut({ scope: 'local' });
      }
    },
    onChange: (listener) => {
      const { data } = auth.onAuthStateChange((event, session) => {
        // The first event is also empty when the session could not be renewed. `currentUser` knows why.
        if (event === 'INITIAL_SESSION' && session === null) return;
        listener(toUser(session?.user));
      });
      return () => {
        data.subscription.unsubscribe();
      };
    },
    requestCode: async (input, locale, captcha) => {
      const email = emailSchema.parse(input);
      const captchaToken = captchaTokenSchema.parse(captcha);
      const { error } = await auth.signInWithOtp({
        email,
        options: {
          shouldCreateUser: true,
          data: { locale },
          ...(captchaToken !== undefined && { captchaToken }),
        },
      });
      throwIf(error);
    },
    verifyCode: async (input, typed) => {
      const email = emailSchema.parse(input);
      const code = signInCodeSchema.safeParse(typed);
      if (!code.success) throw new AuthProblemError('wrong_code');
      const { error } = await auth.verifyOtp({ email, token: code.data, type: 'email' });
      throwIf(error);
    },
    signInWith: async (provider) => {
      const { data, error } = await auth.signInWithOAuth({
        provider,
        options: { redirectTo: page.returnTo, skipBrowserRedirect: true },
      });
      throwIf(error);
      if (data.url === null) throw new AuthProblemError('unknown');
      const returned = await page.openSignInPage(data.url, page.returnTo);
      if (returned === null) return;
      const code = new URL(returned).searchParams.get('code');
      if (code === null) throw new AuthProblemError('unknown');
      throwIf((await auth.exchangeCodeForSession(code)).error);
    },
    signOut: async () => {
      const { error } = await auth.signOut({ scope: 'local' });
      if (!error) return;
      // The client forgets the session before it tells the server. Whoever asked can clean up after
      // the person when it is gone from here, also if the server did not hear about it.
      const { data } = await auth.getSession();
      // The client may say that nobody is here while it still keeps a session it could not renew.
      if (data.session !== null || (await readSession()) !== null) throwIf(error);
    },
    signOutEverywhere: async () => {
      const { error } = await auth.signOut({ scope: 'global' });
      throwIf(error);
    },
    exportData: async () => {
      const { data, error } = await client.rpc('export_my_data');
      throwIf(error);
      return accountExportSchema.parse(data);
    },
    deleteAccount: async () => {
      const { error } = await client.rpc('delete_my_account');
      if (error?.code === '42501') throw new AuthProblemError('has_role', { cause: error });
      throwIf(error);
      // The server already forgot the session. This removes it from the device.
      await auth.signOut({ scope: 'local' });
    },
  };
}
