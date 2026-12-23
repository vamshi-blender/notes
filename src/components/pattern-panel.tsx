import type { PropsWithChildren } from 'react';
import { StyleSheet, View } from 'react-native';

const TILE = 40;
const COLUMNS = 8;
const ROWS = 6;
const COLORS = ['#FF375F', '#FF9F0A', '#FFD60A', '#30D158', '#0A84FF', '#BF5AF2'];

const TILES = Array.from({ length: COLUMNS * ROWS }, (_, index) => {
  const row = Math.floor(index / COLUMNS);
  const diagonal = row + (index % COLUMNS);
  return {
    tile: COLORS[diagonal % COLORS.length],
    dot: COLORS[(diagonal + 3) % COLORS.length],
  };
});

/** Colorful tile pattern that centers its children on top, to show off glass effects. */
export function PatternPanel({ children }: PropsWithChildren) {
  return (
    <View style={styles.panel}>
      <View aria-hidden style={styles.pattern}>
        {TILES.map(({ tile, dot }, index) => (
          <View key={index} style={[styles.tile, { backgroundColor: tile }]}>
            <View style={[styles.dot, { backgroundColor: dot }]} />
          </View>
        ))}
      </View>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  panel: {
    width: TILE * COLUMNS,
    height: TILE * ROWS,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pattern: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    flexDirection: 'row',
    flexWrap: 'wrap',
    borderRadius: 24,
    overflow: 'hidden',
    pointerEvents: 'none',
  },
  tile: {
    width: TILE,
    height: TILE,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dot: {
    width: TILE / 2,
    height: TILE / 2,
    borderRadius: TILE / 4,
  },
});
