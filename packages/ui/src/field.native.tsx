import { StyleSheet, TextInput, View, type TextInputProps } from 'react-native';
import type { FieldProps } from './component.types';
import { Message } from './message.native';
import { AppText } from './text.native';
import { useTheme } from './theme.native';
import { fontSize, radius, spacing, touchSize } from './tokens';

const KINDS: Record<NonNullable<FieldProps['kind']>, TextInputProps> = {
  text: {},
  email: { autoCapitalize: 'none', autoComplete: 'email', autoCorrect: false, inputMode: 'email' },
  code: {
    autoComplete: 'one-time-code',
    inputMode: 'numeric',
    textContentType: 'oneTimeCode',
  },
};

export function Field({
  label,
  kind = 'text',
  value,
  onChangeText,
  onSubmit,
  problem = null,
  isReadOnly = false,
}: FieldProps) {
  const { colors, direction } = useTheme();
  return (
    <View style={styles.field}>
      <AppText>{label}</AppText>
      <TextInput
        {...KINDS[kind]}
        // A phone cannot connect a field to the text under it, so the problem is part of the name.
        aria-label={problem === null ? label : `${label}. ${problem}`}
        editable={!isReadOnly}
        onChangeText={onChangeText}
        onSubmitEditing={onSubmit}
        style={[
          styles.input,
          {
            backgroundColor: colors.surface,
            borderColor: problem === null ? colors.controlBorder : colors.danger,
            color: colors.text,
            // An address or a code is written from left to right in every language.
            writingDirection: kind === 'text' ? direction : 'ltr',
          },
        ]}
        value={value}
      />
      {problem !== null && <Message kind="problem">{problem}</Message>}
    </View>
  );
}

const styles = StyleSheet.create({
  field: { gap: spacing.small },
  input: {
    borderRadius: radius,
    borderWidth: 1,
    fontSize: fontSize.body,
    minHeight: touchSize,
    paddingHorizontal: spacing.medium,
    paddingVertical: spacing.small,
  },
});
