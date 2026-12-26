import { Pressable, StyleSheet } from 'react-native';
import type { ButtonProps } from './component.types';
import { AppText } from './text.native';
import { useTheme } from './theme.native';
import { radius, spacing, touchSize } from './tokens';

const KINDS = {
  main: ['accent', 'onAccent', 'accent'],
  plain: ['surface', 'text', 'controlBorder'],
  danger: ['danger', 'onDanger', 'danger'],
} as const;

export function Button({ label, onPress, disabled = false, kind = 'plain' }: ButtonProps) {
  const { colors } = useTheme();
  const [background, text, border] = KINDS[kind];
  return (
    <Pressable
      aria-disabled={disabled}
      disabled={disabled}
      onPress={onPress}
      role="button"
      style={({ pressed }) => [
        styles.button,
        { backgroundColor: colors[background], borderColor: colors[border] },
        pressed && styles.pressed,
        disabled && styles.disabled,
      ]}
    >
      <AppText color={text}>{label}</AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    alignItems: 'center',
    borderRadius: radius,
    borderWidth: 1,
    justifyContent: 'center',
    minHeight: touchSize,
    minWidth: touchSize,
    paddingHorizontal: spacing.medium,
    paddingVertical: spacing.small,
  },
  pressed: { opacity: 0.7 },
  disabled: { opacity: 0.5 },
});
