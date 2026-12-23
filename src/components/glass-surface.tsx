import { GlassView, isGlassEffectAPIAvailable, isLiquidGlassAvailable } from 'expo-glass-effect';
import type { ViewProps } from 'react-native';

import { ThemedView } from '@/components/themed-view';

/** Interactive Liquid Glass on iOS/iPadOS 26+, with a solid background everywhere else. */
export function GlassSurface(props: ViewProps) {
  if (isLiquidGlassAvailable() && isGlassEffectAPIAvailable()) {
    return <GlassView isInteractive {...props} />;
  }
  return <ThemedView type="backgroundElement" {...props} />;
}
