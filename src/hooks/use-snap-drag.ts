import { useEffect } from 'react';
import { usePanGesture } from 'react-native-gesture-handler';
import { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

export type Point = { x: number; y: number };

const SPRING = { duration: 400, dampingRatio: 0.8 };
/** How far ahead, in seconds, a flick is projected when choosing where to land. */
const FLICK_PROJECTION = 0.15;

type SnapDragOptions = {
  /** Where the center of the view may rest. */
  points: Point[];
  /** Index of the point it currently rests on. */
  index: number;
  /** Current size of the view, used to bring its center under the finger. */
  size: { width: number; height: number };
  onDragStart: () => void;
  onSnap: (index: number) => void;
};

/** Lets a view be dragged or flicked, then springs its center to the nearest point. */
export function useSnapDrag({ points, index, size, onDragStart, onSnap }: SnapDragOptions) {
  const target = points[index];
  const x = useSharedValue(target.x);
  const y = useSharedValue(target.y);
  // Distance from the view's center to the finger, eased in so the view doesn't jump.
  const grabX = useSharedValue(0);
  const grabY = useSharedValue(0);

  // Follow the target when it changes: opening, closing, or rotating the screen.
  useEffect(() => {
    x.set(withSpring(target.x, SPRING));
    y.set(withSpring(target.y, SPRING));
  }, [target.x, target.y, x, y]);

  const gesture = usePanGesture({
    // Leaves small movements to the buttons inside the view.
    minDistance: 8,
    onActivate: (event) => {
      'worklet';
      grabX.set(withSpring(event.x - size.width / 2, SPRING));
      grabY.set(withSpring(event.y - size.height / 2, SPRING));
      scheduleOnRN(onDragStart);
    },
    onUpdate: (event) => {
      'worklet';
      x.set((value) => value + event.changeX);
      y.set((value) => value + event.changeY);
    },
    onDeactivate: (event) => {
      'worklet';
      const currentX = x.get() + grabX.get();
      const currentY = y.get() + grabY.get();
      const landingX = currentX + event.velocityX * FLICK_PROJECTION;
      const landingY = currentY + event.velocityY * FLICK_PROJECTION;
      let nearest = 0;
      let shortest = Infinity;
      points.forEach((point, i) => {
        const distance = Math.hypot(point.x - landingX, point.y - landingY);
        if (distance < shortest) {
          shortest = distance;
          nearest = i;
        }
      });
      grabX.set(0);
      grabY.set(0);
      x.set(currentX);
      y.set(currentY);
      x.set(withSpring(points[nearest].x, { ...SPRING, velocity: event.velocityX }));
      y.set(withSpring(points[nearest].y, { ...SPRING, velocity: event.velocityY }));
      scheduleOnRN(onSnap, nearest);
    },
  });

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: x.get() + grabX.get() },
      { translateY: y.get() + grabY.get() },
      // Shift by half its own size, so x and y are the view's center.
      { translateX: '-50%' },
      { translateY: '-50%' },
    ],
  }));

  return { gesture, animatedStyle };
}
