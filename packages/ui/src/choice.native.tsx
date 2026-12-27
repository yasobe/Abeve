import { Fragment } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Icon } from './icon.native';
import { Line } from './line.native';
import { AppText } from './text.native';
import { useTheme } from './theme.native';
import { spacing, touchSize } from './tokens';

interface RowProps {
  role: 'radio' | 'switch';
  label: string;
  isOn: boolean;
  disabled?: boolean;
  onPress: () => void;
}

/** A mark or the side of the knob shows the choice, also for people who do not see the colors. */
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
      style={({ pressed }) => [styles.row, (pressed || disabled) && styles.faded]}
    >
      <View style={styles.label}>
        <AppText isBold={role === 'radio' && isOn}>{label}</AppText>
      </View>
      {role === 'radio' ? (
        isOn && <Icon color="accent" name="check" />
      ) : (
        <View
          style={[
            styles.track,
            { borderColor: isOn ? colors.accent : colors.controlBorder },
            isOn && [styles.trackOn, { backgroundColor: colors.accent }],
          ]}
        >
          <View
            style={[
              styles.knob,
              { backgroundColor: isOn ? colors.onAccent : colors.controlBorder },
            ]}
          />
        </View>
      )}
    </Pressable>
  );
}

export interface ChoiceProps<Value extends string> {
  label: string;
  value: Value | null;
  options: readonly { value: Value; label: string }[];
  onChange: (value: Value) => void;
}

/** One out of a few, all of them visible. */
export function Choice<Value extends string>(props: ChoiceProps<Value>) {
  return (
    <View>
      <AppText kind="heading">{props.label}</AppText>
      <Options {...props} />
    </View>
  );
}

/** The same without a heading, for a window that already has one. */
export function Options<Value extends string>({
  label,
  value,
  options,
  onChange,
}: ChoiceProps<Value>) {
  return (
    <View aria-label={label} role="radiogroup">
      {options.map((option, index) => (
        <Fragment key={option.value}>
          {index > 0 && <Line />}
          <Row
            isOn={option.value === value}
            label={option.label}
            onPress={() => {
              onChange(option.value);
            }}
            role="radio"
          />
        </Fragment>
      ))}
    </View>
  );
}

export interface ToggleProps {
  label: string;
  value: boolean;
  disabled?: boolean;
  onChange: (value: boolean) => void;
}

export function Toggle({ label, value, disabled = false, onChange }: ToggleProps) {
  return (
    <Row
      disabled={disabled}
      isOn={value}
      label={label}
      onPress={() => {
        onChange(!value);
      }}
      role="switch"
    />
  );
}

const styles = StyleSheet.create({
  row: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: spacing.medium,
    minHeight: touchSize + 4,
    paddingVertical: spacing.small,
  },
  label: { flexGrow: 1, flexShrink: 1 },
  track: {
    alignItems: 'flex-start',
    borderRadius: 16,
    borderWidth: 2,
    height: 32,
    justifyContent: 'center',
    paddingHorizontal: 4,
    width: 52,
  },
  trackOn: { alignItems: 'flex-end' },
  knob: { borderRadius: 10, height: 20, width: 20 },
  faded: { opacity: 0.6 },
});
