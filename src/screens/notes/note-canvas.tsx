import { Canvas, Path, Skia, type SkPath } from '@shopify/react-native-skia';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import {
  GestureDetector,
  GestureStateManager,
  PointerType,
  useManualGesture,
  type GestureTouchEvent,
} from 'react-native-gesture-handler';
import { useSharedValue } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { useTheme } from '@/hooks/use-theme';
import { LiveTextLayer } from '@/screens/notes/handwriting';
import { Strokes } from '@/screens/notes/strokes';

type NoteCanvasProps = {
  strokes: SkPath[];
  onStrokeEnd: (stroke: SkPath) => void;
};

/** Full-page canvas for Apple Pencil. Fingers don't draw. */
export function NoteCanvas({ strokes, onStrokeEnd }: NoteCanvasProps) {
  const theme = useTheme();
  const [emptyPath] = useState(() => Skia.Path.Make());
  const [emptyBuilder] = useState(() => Skia.PathBuilder.Make());

  // The stroke being drawn. It lives on the UI thread and joins `strokes` when the pencil lifts.
  const builder = useSharedValue(emptyBuilder);
  const path = useSharedValue(emptyPath);
  const pencil = useSharedValue({ id: -1, x: 0, y: 0 });

  // Clear it only once `strokes` has been drawn with it, so the ink doesn't blink.
  useEffect(() => {
    path.set(emptyPath);
  }, [strokes, path, emptyPath]);

  const endStroke = (event: GestureTouchEvent) => {
    'worklet';
    const { id, x, y } = pencil.get();
    if (event.changedTouches.some((touch) => touch.id === id)) {
      const stroke = builder.get().lineTo(x, y).build();
      path.set(stroke);
      scheduleOnRN(onStrokeEnd, stroke);
      pencil.set({ id: -1, x: 0, y: 0 });
    }
    // Stay active while a palm is still down, or the next stroke would be missed.
    if (event.numberOfTouches === 0) {
      GestureStateManager.deactivate(event.handlerTag);
    }
  };

  const gesture = useManualGesture({
    onTouchesDown: (event) => {
      'worklet';
      // Ignore a resting palm, both on its own and while the pencil is already drawing.
      if (event.pointerType !== PointerType.STYLUS || pencil.get().id !== -1) {
        return;
      }
      // Claiming the touch stops a sideways stroke from swiping back; fingers still can.
      GestureStateManager.activate(event.handlerTag);
      const { id, x, y } = event.changedTouches[0];
      pencil.set({ id, x, y });
      builder.get().reset().moveTo(x, y);
    },
    onTouchesMove: (event) => {
      'worklet';
      const last = pencil.get();
      const touch = event.changedTouches.find(({ id }) => id === last.id);
      if (!touch) {
        return;
      }
      // Curving through the midpoints rounds off the corners between samples.
      builder.get().quadTo(last.x, last.y, (last.x + touch.x) / 2, (last.y + touch.y) / 2);
      path.set(builder.get().build());
      pencil.set({ id: touch.id, x: touch.x, y: touch.y });
    },
    onTouchesUp: endStroke,
    onTouchesCancel: endStroke,
  });

  return (
    <GestureDetector gesture={gesture}>
      <View style={styles.canvas}>
        {process.env.EXPO_OS === 'ios' && strokes.length > 0 && <LiveTextLayer strokes={strokes} />}
        {/* Fingers reach Live Text underneath. The parent gesture still captures Pencil input. */}
        <Canvas style={styles.canvas} pointerEvents="none">
          <Strokes strokes={strokes} color={theme.text}>
            <Path path={path} />
          </Strokes>
        </Canvas>
      </View>
    </GestureDetector>
  );
}

const styles = StyleSheet.create({
  canvas: {
    flex: 1,
  },
});
