import { GlassView, isGlassEffectAPIAvailable, isLiquidGlassAvailable } from 'expo-glass-effect';
import { Pressable, StyleSheet } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';

type GlassButtonProps = {
  title: string;
  onPress: () => void;
};

/** Liquid Glass button on iOS/iPadOS 26+, with a solid button everywhere else. */
export function GlassButton({ title, onPress }: GlassButtonProps) {
  if (isLiquidGlassAvailable() && isGlassEffectAPIAvailable()) {
    // No pressed opacity here: opacity below 1 breaks the glass, which has its own touch effect.
    return (
      <Pressable accessibilityRole="button" onPress={onPress}>
        <GlassView isInteractive style={styles.button}>
          <ThemedText>{title}</ThemedText>
        </GlassView>
      </Pressable>
    );
  }

  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => pressed && styles.pressed}>
      <ThemedView type="backgroundElement" style={styles.button}>
        <ThemedText>{title}</ThemedText>
      </ThemedView>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    paddingHorizontal: Spacing.five,
    paddingVertical: Spacing.three,
    borderRadius: Spacing.five,
  },
  pressed: {
    opacity: 0.7,
  },
});
