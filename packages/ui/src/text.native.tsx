import type { ReactNode } from 'react';
import { Text } from 'react-native';
import { useTheme } from './theme.native';
import { fontSize, type Colors } from './tokens';

interface AppTextProps {
  /** `title` and `heading` are also headings for a screen reader. */
  kind?: 'title' | 'heading' | 'body' | 'small';
  color?: keyof Colors;
  isBold?: boolean;
  children: ReactNode;
}

/** Text in the direction of the language. It grows with the text size of the phone, without a limit. */
export function AppText({ kind = 'body', color = 'text', isBold, children }: AppTextProps) {
  const { colors, direction } = useTheme();
  const isHeading = kind === 'title' || kind === 'heading';
  return (
    <Text
      {...(isHeading && { role: 'heading', 'aria-level': kind === 'title' ? 1 : 2 })}
      style={{
        color: colors[color],
        fontSize: fontSize[kind],
        fontWeight: (isBold ?? isHeading) ? '700' : '400',
        writingDirection: direction,
      }}
    >
      {children}
    </Text>
  );
}
