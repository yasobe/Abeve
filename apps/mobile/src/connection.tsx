import { Message } from '@repo/ui/native';
import { createContext, use, useEffect, useState, type ReactNode } from 'react';
import { useTranslate } from './preferences';

interface Connection {
  isOnline: boolean;
  /** Grows every time the internet comes back, so what failed is tried again. */
  reconnects: number;
}

const ConnectionContext = createContext<Connection>({ isOnline: true, reconnects: 0 });

/** Only for what to say and when to try again. A request is always tried, because this can be wrong. */
export const useConnection = () => use(ConnectionContext);

interface ConnectionProviderProps {
  onConnectionChange: (run: (isOnline: boolean) => void) => () => void;
  children: ReactNode;
}

export function ConnectionProvider({ onConnectionChange, children }: ConnectionProviderProps) {
  const [connection, setConnection] = useState<Connection>({ isOnline: true, reconnects: 0 });

  useEffect(
    () =>
      onConnectionChange((isOnline) => {
        setConnection((last) => {
          if (last.isOnline === isOnline) return last;
          return { isOnline, reconnects: last.reconnects + (isOnline ? 1 : 0) };
        });
      }),
    [onConnectionChange],
  );

  return <ConnectionContext value={connection}>{children}</ConnectionContext>;
}

export function OfflineBanner() {
  const t = useTranslate();
  return useConnection().isOnline ? null : <Message>{t('offline.banner')}</Message>;
}
