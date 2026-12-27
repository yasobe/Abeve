import { Pressable, StyleSheet } from 'react-native';
import type { ButtonProps } from './component.types';
import { AppText } from './text.native';
import { useTheme } from './theme.native';
import { spacing, touchSize } from './tokens';

const KINDS = {
  main: ['accent', 'onAccent', 'accent'],
  plain: ['surface', 'text', 'controlBorder'],
  quiet: [null, 'accent', null],
  danger: ['danger', 'onDanger', 'danger'],
} as const;

export function Button({ label, onPress, disabled = false, kind = 'plain' }: ButtonProps) {
  const { colors, line, radius } = useTheme();
  const [background, text, border] = KINDS[kind];
  return (
    <Pressable
      aria-disabled={disabled}
      disabled={disabled}
      onPress={onPress}
      role="button"
      style={({ pressed }) => [
        styles.button,
        border === null
          ? styles.quiet
          : {
              backgroundColor: colors[background],
              borderColor: colors[border],
              borderRadius: radius.control,
              borderWidth: line.control,
            },
        pressed && styles.pressed,
        disabled && styles.disabled,
      ]}
    >
      <AppText color={text} isBold>
        {label}
      </AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: touchSize,
    minWidth: touchSize,
    paddingHorizontal: spacing.page,
    paddingVertical: spacing.small,
  },
  quiet: { alignItems: 'flex-start', paddingHorizontal: 0 },
  pressed: { opacity: 0.7 },
  disabled: { opacity: 0.5 },
});
