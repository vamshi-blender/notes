import type { PropsWithChildren } from 'react';
import { Pressable, StyleSheet } from 'react-native';
import Animated, { ZoomIn, ZoomOut } from 'react-native-reanimated';

import { GlassSurface } from '@/components/glass-surface';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';

const ENTERING = ZoomIn.duration(200);
const EXITING = ZoomOut.duration(150);
export const ACTION_POPUP_HEIGHT = 44;

export type Action = { title: string; disabled?: boolean; onPress: () => void };

/** A small glass bar of text buttons. Children go after the actions. */
export function ActionPopup({ actions, children }: PropsWithChildren<{ actions: Action[] }>) {
  return (
    <Animated.View entering={ENTERING} exiting={EXITING}>
      <GlassSurface style={styles.surface}>
        {actions.map((action) => (
          <ActionButton key={action.title} {...action} />
        ))}
        {children}
      </GlassSurface>
    </Animated.View>
  );
}

export function ActionButton({ title, disabled, onPress }: Action) {
  return (
    <Pressable
      role="button"
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        disabled ? styles.disabled : pressed && styles.pressed,
      ]}>
      <ThemedText>{title}</ThemedText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  surface: {
    flexDirection: 'row',
    paddingHorizontal: Spacing.two,
    borderRadius: ACTION_POPUP_HEIGHT / 2,
  },
  button: {
    minHeight: ACTION_POPUP_HEIGHT,
    paddingHorizontal: Spacing.three,
    justifyContent: 'center',
  },
  disabled: {
    opacity: 0.3,
  },
  pressed: {
    opacity: 0.5,
  },
});
