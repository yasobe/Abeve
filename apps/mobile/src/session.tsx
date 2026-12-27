import {
  AuthProblemError,
  reportProblem,
  type AuthService,
  type NotificationService,
  type SignedInUser,
} from '@repo/shared';
import { createContext, use, useEffect, useState, type ReactNode } from 'react';

interface Session {
  status: 'loading' | 'ready';
  /** `null` for a guest, and while loading. */
  user: SignedInUser | null;
}

const SessionContext = createContext<Session>({ status: 'loading', user: null });
export const useSession = () => use(SessionContext);

interface SessionProviderProps {
  auth: AuthService;
  onAppActive: (run: (isActive: boolean) => void) => () => void;
  setActive: (isActive: boolean) => void;
  notifications: NotificationService | null;
  /** Called whenever nobody is signed in. */
  onGuest: () => void;
  /** Called before the screens of a person open, so what is kept for them is ready. */
  onUser: (userId: string) => Promise<void>;
  children: ReactNode;
}

/** Knows who is signed in. It only chooses a screen: the database decides who sees which data. */
export function SessionProvider({
  auth,
  onAppActive,
  setActive,
  notifications,
  onGuest,
  onUser,
  children,
}: SessionProviderProps) {
  const [session, setSession] = useState<Session>({ status: 'loading', user: null });

  useEffect(() => {
    let isOpen = true;
    // Counts what we were told about the person. Only the last one counts.
    let news = 0;
    const show = async (user: SignedInUser | null) => {
      if (!isOpen) return;
      const own = ++news;
      const isOld = () => !isOpen || own !== news;
      if (user !== null) {
        await onUser(user.id);
        if (isOld()) return;
      } else {
        try {
          onGuest();
        } catch (error) {
          reportProblem('Clearing what a person left failed', error);
        }
      }
      setSession({ status: 'ready', user });
    };
    // Another device may have signed this one out.
    const check = () => {
      auth.checkSession().catch((error: unknown) => {
        reportProblem('Checking the session failed', error);
      });
    };
    const start = async () => {
      // Renewing an old session waits for the server. Until then the person sees what is already here.
      const remembered = await auth.rememberedUser();
      if (remembered !== null && news === 0) await show(remembered);
      try {
        await show(await auth.currentUser());
      } catch (error) {
        const isOffline = error instanceof AuthProblemError && error.problem === 'offline';
        if (isOffline && remembered !== null) return;
        reportProblem('Reading the session failed', error);
        await show(null);
      }
    };
    const stopListening = auth.onChange((user) => void show(user));
    void start();
    check();
    const stopWatching = onAppActive((isActive) => {
      setActive(isActive);
      if (isActive) check();
    });
    return () => {
      isOpen = false;
      stopListening();
      stopWatching();
    };
  }, [auth, onAppActive, onGuest, onUser, setActive]);

  // Notifications belong to one session, so a phone that already allowed them says so after every sign-in.
  const userId = session.user?.id;
  useEffect(() => {
    if (userId === undefined) return;
    notifications?.register({ ask: false }).catch((error: unknown) => {
      reportProblem('Registering for notifications failed', error);
    });
  }, [notifications, userId]);

  return <SessionContext value={session}>{children}</SessionContext>;
}
