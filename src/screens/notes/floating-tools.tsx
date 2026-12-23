import { SymbolView, type SymbolViewProps } from 'expo-symbols';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { GestureDetector, GestureHandlerRootView } from 'react-native-gesture-handler';
import Animated, { cubicBezier, useReducedMotion, ZoomIn, ZoomOut } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { FullWindowOverlay } from 'react-native-screens';

import { GlassSurface } from '@/components/glass-surface';
import { Spacing } from '@/constants/theme';
import { useSnapDrag, type Point } from '@/hooks/use-snap-drag';
import { useTheme } from '@/hooks/use-theme';

const TOOLS = [
  { id: 'pen', icon: 'pencil.tip', label: 'Pen' },
  { id: 'highlighter', icon: 'highlighter', label: 'Highlighter' },
  { id: 'eraser', icon: 'eraser', label: 'Eraser' },
  { id: 'lasso', icon: 'lasso', label: 'Lasso' },
  { id: 'ruler', icon: 'ruler', label: 'Ruler' },
] as const;

type ToolId = (typeof TOOLS)[number]['id'];
type Area = { width: number; height: number };

const THICKNESS = 60;
const BUTTON = 48;
/** The tools plus the close button, with the same padding on every side. */
const PANEL_LENGTH = BUTTON * (TOOLS.length + 1) + (THICKNESS - BUTTON);
const EASE_OUT = cubicBezier(0.23, 1, 0.32, 1);
/** Height of the toolbar below the status bar. The button rests under it; the panel may cover it. */
const TOOLBAR_HEIGHT = 56;

type Spot =
  | 'topLeft'
  | 'topRight'
  | 'bottomLeft'
  | 'bottomRight'
  | 'left'
  | 'right'
  | 'top'
  | 'bottom';

/** Edge the panel opens on when the button is tapped in a corner. */
const OPENS_AT: Partial<Record<Spot, Spot>> = {
  topLeft: 'left',
  bottomLeft: 'left',
  topRight: 'right',
  bottomRight: 'right',
};
/** Corner the button returns to when the panel is closed on an edge. */
const CLOSES_TO: Partial<Record<Spot, Spot>> = {
  left: 'bottomLeft',
  right: 'bottomRight',
  top: 'topRight',
  bottom: 'bottomRight',
};

/** A draggable control: a button in the corners, and a panel of tools at the middle of an edge. */
export function FloatingTools() {
  const insets = useSafeAreaInsets();
  const [area, setArea] = useState<Area>();

  return (
    // The native header covers the page whatever its zIndex, so draw in a layer above it.
    // Not modal, so VoiceOver can still reach the page underneath.
    <FullWindowOverlay unstable_accessibilityContainerViewIsModal={false}>
      <GestureHandlerRootView
        style={[
          styles.area,
          {
            top: insets.top,
            bottom: insets.bottom + Spacing.three,
            left: insets.left + Spacing.three,
            right: insets.right + Spacing.three,
          },
        ]}
        onLayout={({ nativeEvent: { layout } }) =>
          setArea({ width: layout.width, height: layout.height })
        }>
        {area && <DraggableTools area={area} />}
      </GestureHandlerRootView>
    </FullWindowOverlay>
  );
}

function DraggableTools({ area }: { area: Area }) {
  const [spot, setSpot] = useState<Spot>('bottomRight');
  // Kept while the panel closes, so its tools don't change direction as they fade out.
  const [isVertical, setIsVertical] = useState(true);
  const [isDragging, setIsDragging] = useState(false);
  const [tool, setTool] = useState<ToolId>('pen');

  const near = THICKNESS / 2;
  const belowToolbar = TOOLBAR_HEIGHT + Spacing.three + near;
  const right = area.width - near;
  const bottom = area.height - near;
  const middleX = area.width / 2;
  const middleY = area.height / 2;
  const spots: (Point & { id: Spot })[] = [
    { id: 'topLeft', x: near, y: belowToolbar },
    { id: 'topRight', x: right, y: belowToolbar },
    { id: 'bottomLeft', x: near, y: bottom },
    { id: 'bottomRight', x: right, y: bottom },
    { id: 'left', x: near, y: middleY },
    { id: 'right', x: right, y: middleY },
    { id: 'top', x: middleX, y: near },
    { id: 'bottom', x: middleX, y: bottom },
  ];

  const isOpen = spot in CLOSES_TO && !isDragging;
  const size = {
    width: isOpen && !isVertical ? PANEL_LENGTH : THICKNESS,
    height: isOpen && isVertical ? PANEL_LENGTH : THICKNESS,
  };

  const moveTo = (next: Spot) => {
    setSpot(next);
    if (next in CLOSES_TO) {
      setIsVertical(next === 'left' || next === 'right');
    }
  };

  const { gesture, animatedStyle } = useSnapDrag({
    points: spots,
    index: spots.findIndex(({ id }) => id === spot),
    size,
    onDragStart: () => setIsDragging(true),
    onSnap: (index) => {
      moveTo(spots[index].id);
      setIsDragging(false);
    },
  });

  const reducedMotion = useReducedMotion();
  const transition = {
    transitionDuration: reducedMotion ? 0 : 300,
    transitionTimingFunction: EASE_OUT,
  };

  // Both layers stay mounted: the glass resizes between them while they cross-fade.
  return (
    <GestureDetector gesture={gesture}>
      <Animated.View style={[styles.draggable, animatedStyle]}>
        <Animated.View entering={ZoomIn.duration(200)} exiting={ZoomOut.duration(150)}>
          <Animated.View style={[size, transition, styles.resizing]}>
            <GlassSurface style={styles.surface}>
              <View style={styles.clip}>
                <Animated.View
                  aria-hidden={!isOpen}
                  style={[
                    styles.layer,
                    !isVertical && styles.horizontal,
                    transition,
                    styles.fading,
                    isOpen ? styles.shown : styles.hidden,
                  ]}>
                  {TOOLS.map(({ id, icon, label }) => (
                    <ToolButton
                      key={id}
                      icon={icon}
                      label={label}
                      selected={id === tool}
                      onPress={() => setTool(id)}
                    />
                  ))}
                  <ToolButton
                    icon="xmark"
                    label="Close tools"
                    onPress={() => moveTo(CLOSES_TO[spot] ?? spot)}
                  />
                </Animated.View>
                <Animated.View
                  aria-hidden={isOpen}
                  style={[
                    styles.layer,
                    transition,
                    styles.fading,
                    isOpen ? styles.hidden : styles.shown,
                  ]}>
                  <ToolButton
                    icon="pencil.and.scribble"
                    label="Open tools"
                    onPress={() => moveTo(OPENS_AT[spot] ?? spot)}
                  />
                </Animated.View>
              </View>
            </GlassSurface>
          </Animated.View>
        </Animated.View>
      </Animated.View>
    </GestureDetector>
  );
}

type ToolButtonProps = {
  icon: SymbolViewProps['name'];
  label: string;
  selected?: boolean;
  onPress: () => void;
};

function ToolButton({ icon, label, selected, onPress }: ToolButtonProps) {
  const theme = useTheme();

  return (
    <Pressable
      role="button"
      aria-label={label}
      aria-selected={selected}
      hitSlop={(THICKNESS - BUTTON) / 2}
      onPress={onPress}
      style={[styles.button, selected && { backgroundColor: theme.backgroundSelected }]}>
      <SymbolView name={icon} size={26} tintColor={theme.text} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  area: {
    position: 'absolute',
    pointerEvents: 'box-none',
  },
  draggable: {
    position: 'absolute',
    top: 0,
    left: 0,
  },
  resizing: {
    transitionProperty: ['width', 'height'],
  },
  fading: {
    transitionProperty: 'opacity',
  },
  surface: {
    flex: 1,
    borderRadius: THICKNESS / 2,
  },
  clip: {
    flex: 1,
    borderRadius: THICKNESS / 2,
    overflow: 'hidden',
  },
  layer: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  shown: {
    opacity: 1,
    pointerEvents: 'auto',
  },
  hidden: {
    opacity: 0,
    pointerEvents: 'none',
  },
  horizontal: {
    flexDirection: 'row',
  },
  button: {
    // Buttons keep their size while the glass around them shrinks.
    flexShrink: 0,
    width: BUTTON,
    height: BUTTON,
    borderRadius: BUTTON / 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
