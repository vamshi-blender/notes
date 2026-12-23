import { Host, Slider, Switch } from '@expo/ui';
import { useState } from 'react';
import { StyleSheet } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';

/** The system's own switch and slider (SwiftUI on iOS and iPadOS). */
export function SystemControls() {
  const [isOn, setIsOn] = useState(false);
  const [level, setLevel] = useState(50);

  return (
    <ThemedView type="backgroundElement" style={styles.card}>
      <Host matchContents={{ vertical: true }} style={styles.control}>
        <Switch
          label={`Switch: ${isOn ? 'On' : 'Off'}`}
          value={isOn}
          onValueChange={setIsOn}
          testID="system-switch"
        />
      </Host>
      <ThemedText>Slider: {Math.round(level)}</ThemedText>
      <Host matchContents={{ vertical: true }} style={styles.control}>
        <Slider
          value={level}
          onValueChange={setLevel}
          min={0}
          max={100}
          testID="system-slider"
        />
      </Host>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  card: {
    width: 320,
    padding: Spacing.three,
    borderRadius: Spacing.four,
    gap: Spacing.three,
  },
  control: {
    width: '100%',
  },
});
