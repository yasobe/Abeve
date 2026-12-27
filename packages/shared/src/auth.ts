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

/** What the check against robots gave the browser or the phone. Only the server can tell if it is real. */
export const captchaTokenSchema = z.string().min(1).max(4096).optional();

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
  /** Fails with `offline` when there is a session here, and the server could not renew it. */
  currentUser(): Promise<SignedInUser | null>;
  /**
   * Whose session is on this device, without asking the server. It may already be closed there, so use it
   * only to show what this device keeps for that person.
   */
  rememberedUser(): Promise<SignedInUser | null>;
  /** Asks the server if this session is still open. Another device may have closed it. */
  checkSession(): Promise<void>;
  /** Returns a function that stops listening. */
  onChange(listener: (user: SignedInUser | null) => void): () => void;
  /**
   * Also creates the account on the first visit. The answer never says if an account exists.
   * `captchaToken` proves that a person asks. The server needs it only after robots are blocked there.
   */
  requestCode(email: string, locale: Locale, captchaToken?: string): Promise<void>;
  verifyCode(email: string, code: string): Promise<void>;
  /** Google and Apple. The buttons stay hidden until their switch is on. */
  signInWith(provider: SignInProvider): Promise<void>;
  /** Signs out of this device. Works without internet, but then the server does not know about it. */
  signOut(): Promise<void>;
  signOutEverywhere(): Promise<void>;
  exportData(): Promise<AccountExport>;
  /** Deletes the account and everything in it. There is no way back. */
  deleteAccount(): Promise<void>;
}
