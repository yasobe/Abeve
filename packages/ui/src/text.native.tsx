import type { ReactNode } from 'react';
import { Text } from 'react-native';
import { useTheme } from './theme.native';
import type { Colors } from './tokens';

interface AppTextProps {
  /** `title` and `heading` are also headings for a screen reader. `row` names one row of a list. */
  kind?: 'title' | 'heading' | 'row' | 'body' | 'small';
  color?: keyof Colors;
  isBold?: boolean;
  children: ReactNode;
}

/** Text in the direction of the language. It grows with the text size of the phone, without a limit. */
export function AppText({ kind = 'body', color = 'text', isBold = false, children }: AppTextProps) {
  const { colors, direction, font, fontSize, titleLine } = useTheme();
  const isHeading = kind === 'title' || kind === 'heading';
  const plain = isBold ? font.strong : font.regular;
  return (
    <Text
      {...(isHeading && { role: 'heading', 'aria-level': kind === 'title' ? 1 : 2 })}
      style={[
        { color: colors[color], fontSize: fontSize[kind], writingDirection: direction },
        isHeading ? font.heading : kind === 'row' ? font.row : plain,
        kind === 'title' && { lineHeight: fontSize.title * titleLine },
      ]}
    >
      {children}
    </Text>
  );
}
