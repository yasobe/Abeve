import { StyleSheet, TextInput, View, type TextInputProps } from 'react-native';
import type { FieldProps } from './component.types';
import { Message } from './message.native';
import { AppText } from './text.native';
import { useTheme } from './theme.native';
import { spacing, touchSize } from './tokens';

const KINDS: Record<NonNullable<FieldProps['kind']>, TextInputProps> = {
  text: {},
  search: {
    autoComplete: 'off',
    // A name in the list is searched as it was typed.
    autoCorrect: false,
    clearButtonMode: 'while-editing',
    inputMode: 'search',
    returnKeyType: 'search',
  },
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
  const { colors, direction, font, fontSize, line, radius } = useTheme();
  return (
    <View style={styles.field}>
      <AppText isBold>{label}</AppText>
      <TextInput
        {...KINDS[kind]}
        // A phone cannot connect a field to the text under it, so the problem is part of the name.
        aria-label={problem === null ? label : `${label}. ${problem}`}
        editable={!isReadOnly}
        onChangeText={onChangeText}
        onSubmitEditing={onSubmit}
        style={[
          styles.input,
          font.regular,
          {
            backgroundColor: colors.surface,
            borderColor: problem === null ? colors.controlBorder : colors.danger,
            borderRadius: radius.control,
            borderWidth: line.control,
            color: colors.text,
            fontSize: fontSize.body,
            // An address or a code is written from left to right in every language.
            writingDirection: kind === 'text' || kind === 'search' ? direction : 'ltr',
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
    minHeight: touchSize,
    paddingHorizontal: spacing.medium,
    paddingVertical: spacing.small,
  },
});
