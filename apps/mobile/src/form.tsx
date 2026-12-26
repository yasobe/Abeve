import { AuthProblemError } from '@repo/shared';
import { colors, fontSize, radius, spacing } from '@repo/ui';
import { useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, Text, TextInput, type TextInputProps } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

/** The building blocks of the sign-in and account screens. */

export function Page({ title, children }: { title: string; children: ReactNode }) {
  return (
    <SafeAreaView style={styles.page}>
      <Text accessibilityRole="header" style={styles.title}>
        {title}
      </Text>
      {children}
    </SafeAreaView>
  );
}

export function Paragraph({ children }: { children: ReactNode }) {
  return <Text style={styles.text}>{children}</Text>;
}

export function Notice({ children }: { children: ReactNode }) {
  return <Text style={styles.notice}>{children}</Text>;
}

/** Read aloud by a screen reader as soon as it appears. */
export function Problem({ children }: { children: ReactNode }) {
  return (
    <Text accessibilityLiveRegion="polite" accessibilityRole="alert" style={styles.problem}>
      {children}
    </Text>
  );
}

interface ActionButtonProps {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  kind?: 'main' | 'plain' | 'danger';
}

export function ActionButton({
  label,
  onPress,
  disabled = false,
  kind = 'plain',
}: ActionButtonProps) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={[styles.button, styles[kind], disabled && styles.disabled]}
    >
      <Text style={[styles.text, kind !== 'plain' && styles.textOnColor]}>{label}</Text>
    </Pressable>
  );
}

export function Field({ label, ...input }: { label: string } & TextInputProps) {
  return (
    <>
      <Text style={styles.text}>{label}</Text>
      <TextInput accessibilityLabel={label} style={styles.input} {...input} />
    </>
  );
}

const SENTENCES = {
  wrong_code: 'הקוד לא נכון, או שעברו 10 דקות. אפשר לבקש קוד חדש.',
  too_many_attempts: 'יותר מדי ניסיונות. אפשר לנסות שוב בעוד כמה דקות.',
  offline: 'אין חיבור לשרת. כדאי לבדוק את האינטרנט ולנסות שוב.',
  unknown: 'משהו השתבש. אפשר לנסות שוב.',
};

/** Runs one action at a time, and keeps a sentence about what went wrong. */
export function useAction() {
  const [isBusy, setIsBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  const run = async (action: () => Promise<void>) => {
    setIsBusy(true);
    setProblem(null);
    try {
      await action();
    } catch (error) {
      const kind = error instanceof AuthProblemError ? error.problem : 'unknown';
      if (kind === 'unknown') console.error('An action failed', error);
      setProblem(SENTENCES[kind]);
    } finally {
      setIsBusy(false);
    }
  };
  return { isBusy, problem, setProblem, run };
}

const styles = StyleSheet.create({
  page: {
    backgroundColor: colors.background,
    flex: 1,
    gap: spacing.medium,
    padding: spacing.medium,
  },
  title: { color: colors.text, fontSize: fontSize.title, fontWeight: '700' },
  text: { color: colors.text, fontSize: fontSize.body, writingDirection: 'rtl' },
  textOnColor: { color: colors.surface },
  notice: {
    backgroundColor: colors.noticeBackground,
    borderRadius: radius,
    color: colors.noticeText,
    padding: spacing.medium,
    writingDirection: 'rtl',
  },
  problem: { color: colors.danger, fontSize: fontSize.body, writingDirection: 'rtl' },
  button: {
    alignItems: 'center',
    borderRadius: radius,
    borderWidth: 1,
    justifyContent: 'center',
    minHeight: 48,
    paddingHorizontal: spacing.medium,
  },
  main: { backgroundColor: colors.accent, borderColor: colors.accent },
  plain: { backgroundColor: colors.surface, borderColor: colors.border },
  danger: { backgroundColor: colors.danger, borderColor: colors.danger },
  disabled: { opacity: 0.5 },
  input: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: radius,
    borderWidth: 1,
    color: colors.text,
    fontSize: fontSize.body,
    minHeight: 48,
    paddingHorizontal: spacing.medium,
  },
});
