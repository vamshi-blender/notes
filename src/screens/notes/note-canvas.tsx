import {
  Canvas,
  Circle,
  DashPathEffect,
  Group,
  Path,
  Rect,
  Skia,
  type SkPath,
  type Transforms3d,
} from '@shopify/react-native-skia';
import { useEffect, useMemo, useState } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import {
  GestureDetector,
  GestureStateManager,
  PointerType,
  useManualGesture,
  type GestureTouchEvent,
} from 'react-native-gesture-handler';
import Animated, {
  cancelAnimation,
  makeMutable,
  useAnimatedReaction,
  useAnimatedStyle,
  useDerivedValue,
  useSharedValue,
  withDecay,
  type SharedValue,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { useTheme } from '@/hooks/use-theme';
import { LiveTextLayer } from '@/screens/notes/handwriting';
import { Strokes, type PenSetting, type Stroke } from '@/screens/notes/strokes';
import { DEFAULT_ERASER_SIZE, eraserRadius, type EraseSegment, type Eraser } from './erase-segment';
import { pagesFor, type Box } from './stroke-geometry';

const TAP_DURATION = 300;
const TAP_DISTANCE = 12;
const DOUBLE_TAP_DELAY = 400;
const SWIPE_DURATION = 600;
const SWIPE_DISTANCE = 50;
const LASSO_COLOR = '#0A84FF';
const MATCH_COLOR = 'rgba(255, 204, 0, 0.45)';
const HANDLE_REACH = 22;
const MIN_SCALE = 0.1;
/** A touch that rests this long before it moves is a palm, or is selecting Live Text. */
const REST_DURATION = 400;
/** Touches this soon after the Pencil lifts are the writing hand settling. */
const WRITING_PAUSE = 500;
/** A finger that stops this long before it lifts doesn't throw the page. */
const THROW_DELAY = 50;

type FingerTap = {
  startedAt: number;
  moved: boolean;
  fingers: { id: number; x: number; y: number; absoluteX: number; absoluteY: number }[];
};

export type LassoDrag = 'loop' | 'move' | 'resize';
/** The box corner being dragged, and the opposite one, which stays put. */
type Corner = { x: number; y: number; fixedX: number; fixedY: number };

function isInside(box: Box | null, x: number, y: number) {
  'worklet';
  return box !== null && x >= box.left && x <= box.right && y >= box.top && y <= box.bottom;
}

function cornerAt(box: Box | null, x: number, y: number): Corner | null {
  'worklet';
  if (box === null) {
    return null;
  }
  const { left, top, right, bottom } = box;
  const cornerX = x < (left + right) / 2 ? left : right;
  const cornerY = y < (top + bottom) / 2 ? top : bottom;
  // Leave room inside a small box to grab it for moving.
  const reach = isInside(box, x, y)
    ? Math.min(HANDLE_REACH, (right - left) / 3, (bottom - top) / 3)
    : HANDLE_REACH;
  return Math.hypot(x - cornerX, y - cornerY) <= reach
    ? { x: cornerX, y: cornerY, fixedX: left + right - cornerX, fixedY: top + bottom - cornerY }
    : null;
}

/** The scale that keeps the corner under the pointer, measured along the box's diagonal. */
function scaleFor(corner: Corner, dx: number, dy: number) {
  'worklet';
  const width = corner.x - corner.fixedX;
  const height = corner.y - corner.fixedY;
  const along = (width + dx) * width + (height + dy) * height;
  return Math.max(MIN_SCALE, along / (width * width + height * height));
}

type NoteCanvasProps = {
  scrollY: SharedValue<number>;
  strokes: Stroke[];
  /** Search matches to highlight, each [x, y, width, height]. */
  matches: number[][];
  pen: PenSetting;
  onStrokeEnd: (stroke: SkPath) => void;
  eraser: Eraser | null;
  onErase: EraseSegment;
  isLasso: boolean;
  selection: Stroke[];
  selectionBox: Box | null;
  /** A drag began: on the selection to move or resize it, or elsewhere to draw a loop. */
  onLassoStart: (kind: LassoDrag) => void;
  onLassoLoop: (loop: SkPath) => void;
  onLassoMove: (dx: number, dy: number) => void;
  onLassoResize: (scale: number, fixedX: number, fixedY: number) => void;
  /** A finger tapped outside the selection. */
  onLassoTap: (x: number, y: number) => void;
  onTwoFingerTap: () => void;
  onUndo: () => void;
  onRedo: () => void;
};

/** Paper for Apple Pencil that gets longer as it fills up. Fingers scroll and don't draw. */
export function NoteCanvas({
  scrollY,
  strokes,
  matches,
  pen,
  onStrokeEnd,
  eraser,
  onErase,
  isLasso,
  selection,
  selectionBox,
  onLassoStart,
  onLassoLoop,
  onLassoMove,
  onLassoResize,
  onLassoTap,
  onTwoFingerTap,
  onUndo,
  onRedo,
}: NoteCanvasProps) {
  const theme = useTheme();
  const [emptyPath] = useState(() => Skia.Path.Make());
  const [emptyBuilder] = useState(() => Skia.PathBuilder.Make());

  const { height } = useWindowDimensions();
  const [pages, setPages] = useState(1);
  const isEmpty = strokes.length === 0;
  const needed = pagesFor(strokes, height);
  // Only a new note gets shorter, so erasing doesn't move the page under the Pencil.
  if (isEmpty ? pages !== 1 : needed > pages) {
    setPages(needed);
  }
  useEffect(() => {
    if (isEmpty) {
      scrollY.set(0);
    }
  }, [isEmpty, scrollY]);
  const lowest = (pages - 1) * height;
  const scroll = useDerivedValue(() => [{ translateY: -scrollY.get() }]);
  const paperPosition = useAnimatedStyle(() => ({ transform: [{ translateY: -scrollY.get() }] }));

  // Live Text only gets the ink around the screen, as an image of a long note is slow to make.
  const [halfScreens, setHalfScreens] = useState(0);
  useAnimatedReaction(
    () => Math.round(scrollY.get() / (height / 2)),
    (current, previous) => {
      if (current !== previous) {
        scheduleOnRN(setHalfScreens, current);
      }
    },
  );
  const nearbyStrokes = useMemo(() => {
    const top = ((halfScreens - 1) * height) / 2;
    return strokes.filter(({ path }) => {
      const bounds = path.getBounds();
      return bounds.y < top + 2 * height && bounds.y + bounds.height > top;
    });
  }, [strokes, halfScreens, height]);

  const [imagedStrokes, setImagedStrokes] = useState<Stroke[]>();
  // The Live Text image shows through see-through ink and would darken it, so it stands in for it.
  const visibleStrokes = strokes.filter(
    (stroke) =>
      !selection.includes(stroke) && !(imagedStrokes === nearbyStrokes && stroke.opacity < 1 && nearbyStrokes.includes(stroke)),
  );

  // The stroke being drawn. It lives on the UI thread and joins `strokes` when the pencil lifts.
  const builder = useSharedValue(emptyBuilder);
  const path = useSharedValue(emptyPath);
  const pencil = useSharedValue({ id: -1, x: 0, y: 0 });
  const activeEraser = useSharedValue<Eraser | null>(null);
  const gestureId = useSharedValue(0);
  const cursor = useSharedValue({ x: -100, y: -100 });
  // Counted here because the library's tap gesture only sees two fingers that land in one event.
  const fingerTap = useSharedValue<FingerTap | null>(null);
  const lastThreeFingerTap = useSharedValue(0);
  // The finger that scrolls. The native scroll view can't tell it from a resting palm.
  const scroller = useSharedValue<{ id: number; y: number; at: number; velocity: number } | null>(null);
  const pencilLiftedAt = useSharedValue(0);

  const lassoDrag = useSharedValue<LassoDrag | null>(null);
  const lassoStart = useSharedValue({ x: 0, y: 0 });
  const lassoCorner = useSharedValue<Corner | null>(null);
  // How the selection is being moved or resized. A new one for each selection, so moved ink and its
  // reset transform reach the screen together.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const drag = useMemo(() => makeMutable<Transforms3d>([]), [selection]);

  // Clear it only once `strokes` has been drawn with it, so the ink doesn't blink.
  useEffect(() => {
    path.set(emptyPath);
  }, [strokes, path, emptyPath]);

  const startLasso = (x: number, y: number) => {
    'worklet';
    const corner = cornerAt(selectionBox, x, y);
    const kind = corner ? 'resize' : isInside(selectionBox, x, y) ? 'move' : 'loop';
    lassoCorner.set(corner);
    lassoStart.set({ x, y });
    lassoDrag.set(kind);
    scheduleOnRN(onLassoStart, kind);
  };

  const endStroke = (event: GestureTouchEvent) => {
    'worklet';
    const { id, x, y } = pencil.get();
    const lifted = event.changedTouches.find(touch => touch.id === id);
    if (lifted) {
      const mode = activeEraser.get();
      if (mode) {
        cursor.set({ x: -100, y: -100 });
        if (lifted.x !== x || lifted.y !== y) {
          scheduleOnRN(onErase, mode, { x, y }, { x: lifted.x, y: lifted.y }, gestureId.get());
        }
        activeEraser.set(null);
      } else if (lassoDrag.get() === 'move') {
        const start = lassoStart.get();
        scheduleOnRN(onLassoMove, x - start.x, y - start.y);
      } else if (lassoDrag.get() === 'resize') {
        const start = lassoStart.get();
        const corner = lassoCorner.get();
        if (corner) {
          const scale = scaleFor(corner, x - start.x, y - start.y);
          scheduleOnRN(onLassoResize, scale, corner.fixedX, corner.fixedY);
        }
      } else if (lassoDrag.get() === 'loop') {
        const loop = builder.get().lineTo(x, y).build();
        path.set(builder.get().reset().build());
        scheduleOnRN(onLassoLoop, loop);
      } else {
        const stroke = builder.get().lineTo(x, y).build();
        path.set(stroke);
        scheduleOnRN(onStrokeEnd, stroke);
      }
      lassoDrag.set(null);
      pencil.set({ id: -1, x: 0, y: 0 });
      pencilLiftedAt.set(Date.now());
    }
    // Stay active while a palm is still down, or the next stroke would be missed.
    if (event.numberOfTouches === 0) {
      GestureStateManager.deactivate(event.handlerTag);
    }
  };

  const gesture = useManualGesture({
    onTouchesDown: (event) => {
      'worklet';
      // Any new touch stops the page, so it can't move under the Pencil.
      cancelAnimation(scrollY);
      scroller.set(null);
      // Fingers and a resting palm don't draw, but a quick two-finger tap switches tools.
      if (event.pointerType !== PointerType.STYLUS || pencil.get().id !== -1) {
        const isFirst = event.numberOfTouches === event.changedTouches.length;
        const tap = isFirst ? { startedAt: Date.now(), moved: false, fingers: [] } : fingerTap.get();
        // No `map` here: React Compiler hoists callbacks that capture nothing, and those crash in worklets.
        fingerTap.set(tap && { ...tap, fingers: [...tap.fingers, ...event.changedTouches] });
        return;
      }
      fingerTap.set(null);
      // Claiming the touch stops a sideways stroke from swiping back; fingers still can.
      GestureStateManager.activate(event.handlerTag);
      const { id, x, y } = event.changedTouches[0];
      pencil.set({ id, x, y });
      activeEraser.set(eraser);
      if (eraser) {
        gestureId.set(gestureId.get() + 1);
        cursor.set({ x, y });
        scheduleOnRN(onErase, eraser, { x, y }, { x, y }, gestureId.get());
        return;
      }
      if (isLasso) {
        startLasso(x, y);
      }
      builder.get().reset().moveTo(x, y);
    },
    onTouchesMove: (event) => {
      'worklet';
      const scrolling = scroller.get();
      if (scrolling) {
        const finger = event.changedTouches.find(({ id }) => id === scrolling.id);
        if (finger) {
          const now = Date.now();
          const distance = scrolling.y - finger.absoluteY;
          const speed = (1000 * distance) / Math.max(1, now - scrolling.at);
          scrollY.set(Math.max(0, Math.min(lowest, scrollY.get() + distance)));
          scroller.set({
            id: finger.id,
            y: finger.absoluteY,
            at: now,
            // Averaged, as single samples are uneven.
            velocity: 0.7 * scrolling.velocity + 0.3 * speed,
          });
        }
        return;
      }
      const tap = fingerTap.get();
      if (tap) {
        let moved = tap.moved;
        let left = 0;
        let right = 0;
        for (const start of tap.fingers) {
          const finger = event.allTouches.find(({ id }) => id === start.id);
          // Measured on the screen, as the page moves along with a scrolling finger.
          const dx = finger ? finger.absoluteX - start.absoluteX : 0;
          const dy = finger ? finger.absoluteY - start.absoluteY : 0;
          moved = moved || Math.hypot(dx, dy) > TAP_DISTANCE;
          if (Math.abs(dx) > SWIPE_DISTANCE && Math.abs(dx) > 2 * Math.abs(dy)) {
            left += dx < 0 ? 1 : 0;
            right += dx > 0 ? 1 : 0;
          }
        }
        const isSwipe = tap.fingers.length === 3 && (left === 3 || right === 3);
        if (isSwipe && Date.now() - tap.startedAt < SWIPE_DURATION) {
          fingerTap.set(null);
          scheduleOnRN(left === 3 ? onUndo : onRedo);
        } else if (
          moved &&
          isLasso &&
          tap.fingers.length === 1 &&
          (isInside(selectionBox, tap.fingers[0].x, tap.fingers[0].y) ||
            cornerAt(selectionBox, tap.fingers[0].x, tap.fingers[0].y) !== null)
        ) {
          // One finger moves or resizes the selection. From here on it's followed like the Pencil.
          const { id, x, y } = tap.fingers[0];
          fingerTap.set(null);
          GestureStateManager.activate(event.handlerTag);
          pencil.set({ id, x, y });
          activeEraser.set(null);
          startLasso(x, y);
        } else if (moved !== tap.moved) {
          fingerTap.set({ ...tap, moved });
          const [start] = tap.fingers;
          const finger = event.allTouches.find(({ id }) => id === start.id);
          if (
            finger &&
            lowest > 0 &&
            event.numberOfTouches === 1 &&
            pencil.get().id === -1 &&
            Math.abs(finger.absoluteY - start.absoluteY) > Math.abs(finger.absoluteX - start.absoluteX) &&
            Date.now() - tap.startedAt < REST_DURATION &&
            tap.startedAt - pencilLiftedAt.get() > WRITING_PAUSE
          ) {
            GestureStateManager.activate(event.handlerTag);
            scroller.set({ id: finger.id, y: finger.absoluteY, at: Date.now(), velocity: 0 });
          }
        }
      }
      const last = pencil.get();
      const touch = event.changedTouches.find(({ id }) => id === last.id);
      if (!touch) {
        return;
      }
      const mode = activeEraser.get();
      if (mode) {
        const next = { x: touch.x, y: touch.y };
        cursor.set(next);
        scheduleOnRN(onErase, mode, { x: last.x, y: last.y }, next, gestureId.get());
        pencil.set({ id: touch.id, ...next });
        return;
      }
      if (lassoDrag.get() === 'move') {
        const start = lassoStart.get();
        drag.set([{ translateX: touch.x - start.x }, { translateY: touch.y - start.y }]);
        pencil.set({ id: touch.id, x: touch.x, y: touch.y });
        return;
      }
      const corner = lassoCorner.get();
      if (lassoDrag.get() === 'resize' && corner) {
        const start = lassoStart.get();
        const { fixedX, fixedY } = corner;
        drag.set([
          { translateX: fixedX },
          { translateY: fixedY },
          { scale: scaleFor(corner, touch.x - start.x, touch.y - start.y) },
          { translateX: -fixedX },
          { translateY: -fixedY },
        ]);
        pencil.set({ id: touch.id, x: touch.x, y: touch.y });
        return;
      }
      // Curving through the midpoints rounds off the corners between samples.
      builder.get().quadTo(last.x, last.y, (last.x + touch.x) / 2, (last.y + touch.y) / 2);
      path.set(builder.get().build());
      pencil.set({ id: touch.id, x: touch.x, y: touch.y });
    },
    onTouchesUp: (event) => {
      'worklet';
      const scrolling = scroller.get();
      if (scrolling) {
        scroller.set(null);
        if (Date.now() - scrolling.at < THROW_DELAY) {
          scrollY.set(withDecay({ velocity: scrolling.velocity, clamp: [0, lowest] }));
        }
      }
      endStroke(event);
      const tap = fingerTap.get();
      if (tap && event.numberOfTouches === 0) {
        fingerTap.set(null);
        const now = Date.now();
        if (tap.moved || now - tap.startedAt > TAP_DURATION) {
          return;
        }
        if (tap.fingers.length === 1) {
          const { x, y } = tap.fingers[0];
          if (isLasso && !isInside(selectionBox, x, y)) {
            scheduleOnRN(onLassoTap, x, y);
          }
        } else if (tap.fingers.length === 2) {
          scheduleOnRN(onTwoFingerTap);
        } else if (tap.fingers.length === 3) {
          const isDouble = now - lastThreeFingerTap.get() < DOUBLE_TAP_DELAY;
          lastThreeFingerTap.set(isDouble ? 0 : now);
          if (isDouble) {
            scheduleOnRN(onUndo);
          }
        }
      }
    },
    onTouchesCancel: (event) => {
      'worklet';
      scroller.set(null);
      fingerTap.set(null);
      endStroke(event);
    },
  });

  return (
    <View style={styles.fill}>
      {/* The detector moves with the paper, as touches are measured from it. */}
      <Animated.View style={paperPosition}>
        <GestureDetector gesture={gesture}>
          <View style={{ height: pages * height }}>
            {process.env.EXPO_OS === 'ios' && !eraser && !isLasso && nearbyStrokes.length > 0 && (
              <LiveTextLayer strokes={nearbyStrokes} onShow={setImagedStrokes} />
            )}
          </View>
        </GestureDetector>
      </Animated.View>
      {/* As big as the screen; the ink moves with the scroll. Touches reach the page underneath. */}
      <Canvas style={StyleSheet.absoluteFill} pointerEvents="none">
        <Group transform={scroll}>
          {matches.map(([x, y, width, height], index) => (
            <Rect key={index} x={x} y={y} width={width} height={height} color={MATCH_COLOR} />
          ))}
          <Strokes strokes={visibleStrokes} color={theme.text}>
            <Path
              path={path}
              strokeWidth={isLasso ? 2 : pen.width}
              opacity={isLasso ? 1 : pen.opacity}
              color={isLasso ? LASSO_COLOR : (pen.color ?? theme.text)}>
              {isLasso && <DashPathEffect intervals={[6, 6]} />}
            </Path>
          </Strokes>
          {selectionBox && (
            <Group transform={drag}>
              <Strokes strokes={selection} color={theme.text} />
              <Rect
                x={selectionBox.left}
                y={selectionBox.top}
                width={selectionBox.right - selectionBox.left}
                height={selectionBox.bottom - selectionBox.top}
                color={LASSO_COLOR}
                style="stroke"
                strokeWidth={1.5}>
                <DashPathEffect intervals={[6, 4]} />
              </Rect>
              {[selectionBox.left, selectionBox.right].map((x) =>
                [selectionBox.top, selectionBox.bottom].map((y) => (
                  <Circle key={`${x},${y}`} cx={x} cy={y} r={6} color={LASSO_COLOR} />
                )),
              )}
            </Group>
          )}
          <Circle c={cursor} r={eraserRadius(eraser ?? DEFAULT_ERASER_SIZE)} color={theme.text} style="stroke" strokeWidth={1} />
        </Group>
      </Canvas>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: {
    flex: 1,
  },
});
