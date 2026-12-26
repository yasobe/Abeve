import { z } from 'zod';
import type { Locale } from './i18n';

/** Keep in sync with otp_length in supabase/config.jsonc. */
export const SIGN_IN_CODE_LENGTH = 8;

export const emailSchema = z.string().trim().toLowerCase().pipe(z.email());

/** People copy codes with spaces and dashes. */
export const signInCodeSchema = z
  .string()
  .transform((code) => code.replace(/[\s-]/g, ''))
  .pipe(z.string().regex(new RegExp(`^\\d{${SIGN_IN_CODE_LENGTH}}$`)));

export type SignInProvider = 'google' | 'apple';

export interface SignedInUser {
  id: string;
  email: string;
}

/** Everything that is stored about one person. New tables appear here without a new app version. */
export const accountExportSchema = z.looseObject({
  account: z.object({ id: z.uuid(), email: z.string() }),
});
export type AccountExport = z.infer<typeof accountExportSchema>;

export type AuthProblem =
  'wrong_code' | 'too_many_attempts' | 'blocked' | 'has_role' | 'offline' | 'unknown';

/** The screens translate `problem` to a sentence. */
export class AuthProblemError extends Error {
  readonly problem: AuthProblem;
  constructor(problem: AuthProblem, options?: ErrorOptions) {
    super(`Sign-in problem: ${problem}`, options);
    this.name = 'AuthProblemError';
    this.problem = problem;
  }
}

/** The only way apps reach accounts. Who may see which data is decided by the database, not here. */
export interface AuthService {
  currentUser(): Promise<SignedInUser | null>;
  /** Asks the server if this session is still open. Another device may have closed it. */
  checkSession(): Promise<void>;
  /** Returns a function that stops listening. */
  onChange(listener: (user: SignedInUser | null) => void): () => void;
  /** Also creates the account on the first visit. The answer never says if an account exists. */
  requestCode(email: string, locale: Locale): Promise<void>;
  verifyCode(email: string, code: string): Promise<void>;
  /** Google and Apple. The buttons stay hidden until their switch is on. */
  signInWith(provider: SignInProvider): Promise<void>;
  signOut(): Promise<void>;
  signOutEverywhere(): Promise<void>;
  exportData(): Promise<AccountExport>;
  /** Deletes the account and everything in it. There is no way back. */
  deleteAccount(): Promise<void>;
}
