import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

/** Layout aid: red = the app's outer edge, blue = the safe area. Never blocks touches. */
export function AppBounds() {
  const insets = useSafeAreaInsets();

  return (
    <View style={[styles.overlay, styles.edge]}>
      <View style={[styles.overlay, styles.safeArea, insets]} />
    </View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    pointerEvents: 'none',
  },
  edge: {
    borderWidth: 4,
    borderColor: '#FF3B30',
    zIndex: 1000,
  },
  safeArea: {
    borderWidth: 2,
    borderColor: '#0A84FF',
  },
});
