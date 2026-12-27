import {
  AuthProblemError,
  emailSchema,
  signInCodeSchema,
  type AuthService,
  type SignedInUser,
} from './auth';

/** No mail is sent in this mode, so the sign-in screen shows this code. */
export const LOCAL_SIGN_IN_CODE = '12345678';
const MAX_ATTEMPTS = 5;

/** LOCAL SUBSTITUTE: used only in development, until a Supabase project is configured. */
export function createMemoryAuthService({ signedInAs }: { signedInAs?: string } = {}): AuthService {
  const accounts = new Map<string, SignedInUser>();
  const attempts = new Map<string, number>();
  const listeners = new Set<(user: SignedInUser | null) => void>();
  let nextId = 1;
  let current: SignedInUser | null = null;

  const accountOf = (email: string) => {
    const account = accounts.get(email) ?? {
      id: `00000000-0000-4000-9000-${String(nextId++).padStart(12, '0')}`,
      email,
    };
    accounts.set(email, account);
    return account;
  };
  const change = (user: SignedInUser | null) => {
    current = user;
    for (const listener of listeners) listener(user);
  };
  const signOut = () => {
    change(null);
    return Promise.resolve();
  };
  if (signedInAs !== undefined) current = accountOf(signedInAs);

  return {
    currentUser: () => Promise.resolve(current),
    rememberedUser: () => Promise.resolve(current),
    checkSession: () => Promise.resolve(),
    onChange: (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    requestCode: async (input) => {
      attempts.set(await emailSchema.parseAsync(input), 0);
    },
    verifyCode: async (input, typed) => {
      const email = await emailSchema.parseAsync(input);
      const count = attempts.get(email);
      if (count === undefined) throw new AuthProblemError('wrong_code');
      if (count >= MAX_ATTEMPTS) throw new AuthProblemError('too_many_attempts');
      if (signInCodeSchema.safeParse(typed).data !== LOCAL_SIGN_IN_CODE) {
        attempts.set(email, count + 1);
        throw new AuthProblemError('wrong_code');
      }
      attempts.delete(email);
      change(accountOf(email));
    },
    signInWith: () => Promise.reject(new AuthProblemError('unknown')),
    signOut,
    signOutEverywhere: signOut,
    exportData: () =>
      current === null
        ? Promise.reject(new Error('not signed in'))
        : Promise.resolve({ account: { ...current } }),
    deleteAccount: () => {
      if (current !== null) accounts.delete(current.email);
      return signOut();
    },
  };
}
