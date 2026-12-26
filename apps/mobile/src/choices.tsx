import { AppText, radius, spacing, touchSize, useTheme } from '@repo/ui/native';
import { Pressable, StyleSheet, View } from 'react-native';

interface RowProps {
  role: 'radio' | 'switch';
  label: string;
  isOn: boolean;
  disabled?: boolean;
  onPress: () => void;
}

/** The mark shows the choice without color, for people who do not see the difference. */
function Row({ role, label, isOn, disabled = false, onPress }: RowProps) {
  const { colors } = useTheme();
  return (
    <Pressable
      aria-checked={isOn}
      aria-disabled={disabled}
      aria-label={label}
      disabled={disabled}
      onPress={onPress}
      role={role}
      style={[
        styles.row,
        {
          backgroundColor: colors.surface,
          borderColor: isOn ? colors.accent : colors.controlBorder,
        },
        disabled && styles.disabled,
      ]}
    >
      <View style={styles.label}>
        <AppText isBold={isOn}>{label}</AppText>
      </View>
      <View
        style={[
          styles.mark,
          role === 'radio' && styles.round,
          { borderColor: isOn ? colors.accent : colors.controlBorder },
          isOn && { backgroundColor: colors.accent },
        ]}
      >
        {isOn && <AppText color="onAccent">✓</AppText>}
      </View>
    </Pressable>
  );
}

interface ChoiceProps<Value extends string> {
  label: string;
  value: Value;
  options: readonly { value: Value; label: string }[];
  onChange: (value: Value) => void;
}

/** One out of a few, all of them visible. */
export function Choice<Value extends string>({
  label,
  value,
  options,
  onChange,
}: ChoiceProps<Value>) {
  return (
    <View aria-label={label} role="radiogroup" style={styles.group}>
      <AppText kind="heading">{label}</AppText>
      {options.map((option) => (
        <Row
          isOn={option.value === value}
          key={option.value}
          label={option.label}
          onPress={() => {
            onChange(option.value);
          }}
          role="radio"
        />
      ))}
    </View>
  );
}

interface ToggleProps {
  label: string;
  value: boolean;
  disabled?: boolean;
  onChange: (value: boolean) => void;
}

export function Toggle({ label, value, disabled, onChange }: ToggleProps) {
  return (
    <Row
      {...(disabled !== undefined && { disabled })}
      isOn={value}
      label={label}
      onPress={() => {
        onChange(!value);
      }}
      role="switch"
    />
  );
}

const MARK = 28;

const styles = StyleSheet.create({
  group: { gap: spacing.small },
  row: {
    alignItems: 'center',
    borderRadius: radius,
    borderWidth: 1,
    flexDirection: 'row',
    gap: spacing.medium,
    minHeight: touchSize,
    paddingHorizontal: spacing.medium,
    paddingVertical: spacing.small,
  },
  label: { flexShrink: 1, flexGrow: 1 },
  mark: {
    alignItems: 'center',
    borderRadius: 6,
    borderWidth: 2,
    justifyContent: 'center',
    minHeight: MARK,
    minWidth: MARK,
  },
  round: { borderRadius: MARK },
  disabled: { opacity: 0.5 },
});
