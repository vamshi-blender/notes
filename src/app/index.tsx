import { StyleSheet } from 'react-native';

import { ComponentGallery } from '@/components/component-gallery';
import { ThemedView } from '@/components/themed-view';

export default function HomeScreen() {
  return (
    <ThemedView style={styles.container}>
      <ComponentGallery />
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
});
