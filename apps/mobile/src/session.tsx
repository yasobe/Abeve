import type { AuthService, SignedInUser } from '@repo/shared';
import { createContext, use, useEffect, useState, type ReactNode } from 'react';

type Session = { status: 'loading' } | { status: 'ready'; user: SignedInUser | null };

const SessionContext = createContext<Session>({ status: 'loading' });
export const useSession = () => use(SessionContext);

interface SessionProviderProps {
  auth: AuthService;
  onAppActive: (run: (isActive: boolean) => void) => () => void;
  setActive: (isActive: boolean) => void;
  children: ReactNode;
}

/** Knows who is signed in. It only chooses a screen: the database decides who sees which data. */
export function SessionProvider({ auth, onAppActive, setActive, children }: SessionProviderProps) {
  const [session, setSession] = useState<Session>({ status: 'loading' });

  useEffect(() => {
    let isOpen = true;
    const show = (user: SignedInUser | null) => {
      if (isOpen) setSession({ status: 'ready', user });
    };
    // Another device may have signed this one out.
    const check = () => {
      auth.checkSession().catch((error: unknown) => {
        console.error('Checking the session failed', error);
      });
    };
    const stopListening = auth.onChange(show);
    auth.currentUser().then(show, (error: unknown) => {
      console.error('Reading the session failed', error);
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
  }, [auth, onAppActive, setActive]);

  return <SessionContext value={session}>{children}</SessionContext>;
}
