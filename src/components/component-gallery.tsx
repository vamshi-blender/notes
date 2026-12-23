import { StyleSheet, View } from 'react-native';

import { SystemControls } from '@/components/system-controls';

/** Fallback for platforms without SwiftUI. See component-gallery.ios.tsx for the full gallery. */
export function ComponentGallery() {
  return (
    <View style={styles.container}>
      <SystemControls />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
