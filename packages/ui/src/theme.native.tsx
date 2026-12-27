import { createContext, use, useMemo, type ReactNode } from 'react';
import { Platform, type TextStyle } from 'react-native';
import { looks, type Colors, type Look, type LookTokens, type Scheme } from './tokens';

interface ThemeSettings {
  scheme: Scheme;
  direction: 'rtl' | 'ltr';
  look: Look;
}

interface Theme extends ThemeSettings, Omit<LookTokens, 'colors' | 'fonts'> {
  colors: Colors;
  font: Record<keyof LookTokens['fonts'], TextStyle>;
}

const ThemeContext = createContext<Theme | null>(null);

export function useTheme(): Theme {
  const theme = use(ThemeContext);
  if (theme === null) throw new Error('This component needs a ThemeProvider above it');
  return theme;
}

interface ThemeProviderProps extends Omit<ThemeSettings, 'look'> {
  look?: Look;
  /** `false` when the files of the look could not be read. The phone then uses its own font. */
  hasFonts?: boolean;
  children: ReactNode;
}

function createTheme(settings: ThemeSettings, hasFonts: boolean): Theme {
  const { colors, fonts, ...shapes } = looks[settings.look];
  const styleOf = ({ native, weight }: LookTokens['fonts']['regular']): TextStyle => {
    if (!hasFonts) return { fontWeight: weight >= 600 ? '700' : '400' };
    if (Platform.OS !== 'web') return { fontFamily: native };
    // Only a browser accepts a list. It shows the next one until the file arrives.
    return { fontFamily: `${native}, ${native}-Latin, system-ui, sans-serif` };
  };
  return {
    ...settings,
    ...shapes,
    colors: colors[settings.scheme],
    font: {
      regular: styleOf(fonts.regular),
      strong: styleOf(fonts.strong),
      heading: styleOf(fonts.heading),
      row: styleOf(fonts.row),
    },
  };
}

export function ThemeProvider({
  scheme,
  direction,
  look = 'precise',
  hasFonts = true,
  children,
}: ThemeProviderProps) {
  const theme = useMemo(
    () => createTheme({ scheme, direction, look }, hasFonts),
    [scheme, direction, look, hasFonts],
  );
  return <ThemeContext value={theme}>{children}</ThemeContext>;
}
