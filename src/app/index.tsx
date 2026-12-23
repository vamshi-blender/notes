import { useState } from 'react';
import { StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { GlassButton } from '@/components/glass-button';
import { PatternPanel } from '@/components/pattern-panel';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { BottomTabInset, Spacing } from '@/constants/theme';

export default function HomeScreen() {
  const [taps, setTaps] = useState(0);

  return (
    <ThemedView style={styles.container}>
      <SafeAreaView style={styles.content}>
        <ThemedText type="title" style={styles.centerText}>
          Hello, iPhone!
        </ThemedText>
        <ThemedText themeColor="textSecondary" style={styles.centerText}>
          Your placeholder app is running.
        </ThemedText>
        <PatternPanel>
          <GlassButton
            title={`Tapped ${taps} ${taps === 1 ? 'time' : 'times'}`}
            onPress={() => setTaps((count) => count + 1)}
          />
        </PatternPanel>
      </SafeAreaView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  content: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.four,
    paddingHorizontal: Spacing.four,
    paddingBottom: BottomTabInset,
  },
  centerText: {
    textAlign: 'center',
  },
});
