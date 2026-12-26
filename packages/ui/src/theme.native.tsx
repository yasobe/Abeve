import { createContext, use, useMemo, type ReactNode } from 'react';
import { palettes, type Colors, type Scheme } from './tokens';

interface Theme {
  scheme: Scheme;
  colors: Colors;
  direction: 'rtl' | 'ltr';
}

const ThemeContext = createContext<Theme | null>(null);

export function useTheme(): Theme {
  const theme = use(ThemeContext);
  if (theme === null) throw new Error('This component needs a ThemeProvider above it');
  return theme;
}

interface ThemeProviderProps extends Omit<Theme, 'colors'> {
  children: ReactNode;
}

export function ThemeProvider({ scheme, direction, children }: ThemeProviderProps) {
  const theme = useMemo(
    () => ({ scheme, direction, colors: palettes[scheme] }),
    [scheme, direction],
  );
  return <ThemeContext value={theme}>{children}</ThemeContext>;
}
