import {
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
  children: ReactNode;
}

/** Knows who is signed in. It only chooses a screen: the database decides who sees which data. */
export function SessionProvider({
  auth,
  onAppActive,
  setActive,
  notifications,
  onGuest,
  children,
}: SessionProviderProps) {
  const [session, setSession] = useState<Session>({ status: 'loading', user: null });

  useEffect(() => {
    let isOpen = true;
    const show = (user: SignedInUser | null) => {
      if (!isOpen) return;
      if (user === null) {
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
    const stopListening = auth.onChange(show);
    auth.currentUser().then(show, (error: unknown) => {
      reportProblem('Reading the session failed', error);
      show(null);
    });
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
  }, [auth, onAppActive, onGuest, setActive]);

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
