import { useEffect, useState } from 'react';
import { AccessibilityInfo, Modal, ScrollView, StyleSheet, View } from 'react-native';
import { Button } from './button.native';
import type { ConfirmDialogProps } from './component.types';
import { Message } from './message.native';
import { AppText } from './text.native';
import { useTheme } from './theme.native';
import { radius, spacing } from './tokens';

function useReducedMotion(): boolean {
  const [isReduced, setIsReduced] = useState(false);
  useEffect(() => {
    const listener = AccessibilityInfo.addEventListener('reduceMotionChanged', setIsReduced);
    AccessibilityInfo.isReduceMotionEnabled().then(setIsReduced, (error: unknown) => {
      console.error('Reading the motion setting failed', error);
    });
    return () => {
      listener.remove();
    };
  }, []);
  return isReduced;
}

export function ConfirmDialog({
  isOpen,
  title,
  text,
  confirmLabel,
  cancelLabel,
  onConfirm,
  onCancel,
  isBusy = false,
  problem = null,
}: ConfirmDialogProps) {
  const { colors, direction } = useTheme();
  const isReduced = useReducedMotion();
  return (
    <Modal
      animationType={isReduced ? 'none' : 'fade'}
      aria-label={title}
      // The back button of Android, and Escape in a browser.
      onRequestClose={() => {
        if (!isBusy) onCancel();
      }}
      transparent
      visible={isOpen}
    >
      {/* A window of its own, so it does not get the direction of the screen below it. */}
      <View accessibilityViewIsModal style={[styles.backdrop, { direction }]}>
        <ScrollView
          contentContainerStyle={styles.content}
          style={[
            styles.dialog,
            { backgroundColor: colors.surface, borderColor: colors.controlBorder },
          ]}
        >
          <AppText kind="heading">{title}</AppText>
          <AppText>{text}</AppText>
          {problem !== null && <Message kind="problem">{problem}</Message>}
          <Button disabled={isBusy} label={cancelLabel} onPress={onCancel} />
          <Button disabled={isBusy} kind="danger" label={confirmLabel} onPress={onConfirm} />
        </ScrollView>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    backgroundColor: 'rgba(0, 0, 0, 0.6)',
    flex: 1,
    justifyContent: 'center',
    padding: spacing.large,
  },
  // The text may be very large, so the window scrolls instead of cutting a button.
  dialog: { borderRadius: radius, borderWidth: 1, flexGrow: 0, maxHeight: '100%' },
  content: { gap: spacing.medium, padding: spacing.large },
});
