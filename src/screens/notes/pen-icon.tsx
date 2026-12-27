import { BlurMask, Canvas, Group, LinearGradient, Path, Rect, vec } from '@shopify/react-native-skia';
import { StyleSheet, Text, View } from 'react-native';

import { PEN_SIZES, type PenSetting } from './strokes';

/** Also the diameter of the button, whose round edge cuts off the pen's end. */
export const PEN_ICON_SIZE = 80;

const TIP =
  'M37.5 24.6C38 22 38.5 19.6 38.9 18Q39.3 16.4 40 16.4Q40.7 16.4 41.1 18C41.5 19.6 42 22 42.5 24.6Z';
/** Left open at the tip, so its edge lines run only along the sides. */
const BODY = 'M37.3 24.6L32 44Q31 47.5 31 50V84H49V50Q49 47.5 48 44L42.7 24.6';
const BAND_CENTER = 57.25;
/** Height of the band for each pen size. Only the thickest is measured from Apple Notes. */
const BAND_HEIGHTS = [1.5, 2.75, 4, 5.25, 6.5];
const LEFT = vec(31, 0);
const RIGHT = vec(49, 0);

type PenIconProps = Required<PenSetting>;

/**
 * The pen as Apple Notes draws it: its tip and band in the ink color, with the opacity below.
 * The band is thicker for thicker lines.
 */
export function PenIcon({ color, opacity, width }: PenIconProps) {
  const bandHeight = BAND_HEIGHTS[PEN_SIZES.indexOf(width)];
  const band = { x: 31, y: BAND_CENTER - bandHeight / 2, width: 18, height: bandHeight };
  const percent = Math.round(opacity * 100);

  return (
    <View style={styles.icon}>
      <Canvas style={StyleSheet.absoluteFill}>
        <Path path={TIP} color={color} />
        <Path path={TIP} color="#0000000C" />
        <Group clip={BODY}>
          <Path path={BODY}>
            <LinearGradient
              start={LEFT}
              end={RIGHT}
              colors={['#1E1E1E', '#1E1E1E', '#2C2C2C', '#363636', '#3E3E3E', '#3C3C3C']}
              positions={[0, 0.17, 0.39, 0.5, 0.72, 1]}
            />
          </Path>
          <Path path={BODY} style="stroke" strokeWidth={4.5} color="#212121">
            <BlurMask blur={0.5} style="normal" />
          </Path>
          <Path path={BODY} style="stroke" strokeWidth={2.2} color="#2D2D2D" />
        </Group>
        <Rect {...band} color={color} />
        <Rect {...band}>
          <LinearGradient
            start={LEFT}
            end={RIGHT}
            colors={['#00000022', '#00000000', '#00000000', '#00000018']}
            positions={[0, 0.6, 0.85, 1]}
          />
        </Rect>
      </Canvas>
      {percent < 100 && (
        <Text allowFontScaling={false} style={styles.percent}>
          {percent}
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  icon: {
    width: PEN_ICON_SIZE,
    height: PEN_ICON_SIZE,
  },
  percent: {
    position: 'absolute',
    top: 70.5,
    left: 0,
    right: 0,
    color: '#FFFFFF80',
    fontSize: 6.5,
    lineHeight: 8,
    letterSpacing: 0.3,
    textAlign: 'center',
  },
});
