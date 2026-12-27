import { Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Button } from './button.native';
import type { SheetProps } from './component.types';
import { useCovered } from './covered.native';
import { AppText } from './text.native';
import { useTheme } from './theme.native';
import { spacing } from './tokens';
import { useReducedMotion } from './use-reduced-motion.native';

/** A window from the bottom for one thing on the side, that leaves the screen as it was. */
export function Sheet({ isOpen, title, closeLabel, onClose, children }: SheetProps) {
  const { colors, direction, radius } = useTheme();
  const isReduced = useReducedMotion();
  const isCovered = useCovered();
  return (
    <Modal
      animationType={isReduced ? 'none' : 'slide'}
      aria-label={title}
      // The back button of Android, and Escape in a browser.
      onRequestClose={onClose}
      transparent
      visible={isOpen && !isCovered}
    >
      {/* A window of its own, so it does not get the direction of the screen below it. */}
      <View accessibilityViewIsModal style={[styles.screen, { direction }]}>
        {/* A shortcut for a finger. Everyone else has the button. */}
        <Pressable
          accessible={false}
          aria-hidden
          focusable={false}
          onPress={onClose}
          style={styles.outside}
          tabIndex={-1}
        />
        <ScrollView
          contentContainerStyle={styles.content}
          style={[
            styles.sheet,
            {
              backgroundColor: colors.surface,
              borderTopEndRadius: radius.window,
              borderTopStartRadius: radius.window,
            },
          ]}
        >
          <AppText kind="heading">{title}</AppText>
          {children}
          <Button label={closeLabel} onPress={onClose} />
        </ScrollView>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  screen: { backgroundColor: 'rgba(0, 0, 0, 0.6)', flex: 1, justifyContent: 'flex-end' },
  outside: { flex: 1, minHeight: 48 },
  sheet: { flexGrow: 0, flexShrink: 1 },
  content: { gap: spacing.medium, padding: spacing.page, paddingBottom: 36 },
});
