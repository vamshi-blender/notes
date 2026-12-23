import { Link } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { SystemControls } from '@/components/system-controls';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';

/** Fallback for platforms without SwiftUI. See component-gallery.ios.tsx for the full gallery. */
export function ComponentGallery() {
  return (
    <View style={styles.container}>
      <Link href="/notes">
        <ThemedText type="linkPrimary">Open notes</ThemedText>
      </Link>
      <SystemControls />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.three,
  },
});
