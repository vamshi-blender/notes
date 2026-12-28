import { SymbolView, type SymbolViewProps } from 'expo-symbols';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { GestureDetector, GestureHandlerRootView } from 'react-native-gesture-handler';
import Animated, { cubicBezier, FadeIn, useReducedMotion, ZoomIn, ZoomOut } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { FullWindowOverlay } from 'react-native-screens';

import { GlassSurface } from '@/components/glass-surface';
import { Spacing } from '@/constants/theme';
import { useSnapDrag, type Point } from '@/hooks/use-snap-drag';
import { useTheme } from '@/hooks/use-theme';
import type { EraserSetting } from './erase-segment';
import { PEN_ICON_SIZE, PenIcon } from './pen-icon';
import type { PenSetting } from './strokes';
import { EraserPopover, PenColor, PenPopover } from './tool-popovers';

const TOOLS = [
  { id: 'pen', icon: 'pencil.tip', label: 'Pen' },
  { id: 'highlighter', icon: 'highlighter', label: 'Highlighter' },
  { id: 'eraser', icon: 'eraser', label: 'Eraser' },
  { id: 'lasso', icon: 'lasso', label: 'Lasso' },
  { id: 'ruler', icon: 'ruler', label: 'Ruler' },
] as const;

export type ToolId = (typeof TOOLS)[number]['id'];
type ToolProps = {
  tool: ToolId;
  setTool: (tool: ToolId) => void;
  pen: PenSetting;
  setPen: (pen: PenSetting) => void;
  eraser: EraserSetting;
  setEraser: (eraser: EraserSetting) => void;
};
type Area = { width: number; height: number };

/** Diameter of the closed button. */
const CLOSED = PEN_ICON_SIZE;
/** Space between the controls and the edges of the screen, like in Apple Notes. */
const MARGIN = 20;
const THICKNESS = 60;
const BUTTON = 48;
/** The tools plus the color and close buttons, with the same padding on every side. */
const PANEL_LENGTH = BUTTON * (TOOLS.length + 2) + (THICKNESS - BUTTON);
const PANEL_PADDING = (THICKNESS - BUTTON) / 2;
/** Where the color button starts, right after the tools. */
const COLOR_OFFSET = PANEL_PADDING + BUTTON * TOOLS.length;
const ZOOM_DURATION = 200;
const EASE_OUT = cubicBezier(0.23, 1, 0.32, 1);
/** Height of the toolbar below the status bar. The button rests under it; the panel may cover it. */
export const TOOLBAR_HEIGHT = 56;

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
export function FloatingTools(props: ToolProps) {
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
            bottom: MARGIN,
            left: insets.left + MARGIN,
            right: insets.right + MARGIN,
          },
        ]}
        onLayout={({ nativeEvent: { layout } }) =>
          setArea({ width: layout.width, height: layout.height })
        }>
        {area && <DraggableTools area={area} {...props} />}
      </GestureHandlerRootView>
    </FullWindowOverlay>
  );
}

function DraggableTools({
  area,
  tool,
  setTool,
  pen,
  setPen,
  eraser,
  setEraser,
}: { area: Area } & ToolProps) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const [spot, setSpot] = useState<Spot>('bottomRight');
  // Kept while the panel closes, so its tools don't change direction as they fade out.
  const [isVertical, setIsVertical] = useState(true);
  const [isDragging, setIsDragging] = useState(false);
  // The button whose popover is open.
  const [openOptions, setOpenOptions] = useState<ToolId | 'color' | null>(null);
  const [isPickerOpen, setIsPickerOpen] = useState(false);

  // A Skia canvas that mounts while the button zooms in stays blank, so the pen waits for it.
  const [hasZoomedIn, setHasZoomedIn] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setHasZoomedIn(true), ZOOM_DURATION + 50);
    return () => clearTimeout(timer);
  }, []);

  const near = THICKNESS / 2;
  const nearClosed = CLOSED / 2;
  const belowToolbar = TOOLBAR_HEIGHT + Spacing.three + nearClosed;
  const cornerRight = area.width - nearClosed;
  const cornerBottom = area.height - nearClosed;
  const middleX = area.width / 2;
  const middleY = area.height / 2;
  const spots: (Point & { id: Spot })[] = [
    { id: 'topLeft', x: nearClosed, y: belowToolbar },
    { id: 'topRight', x: cornerRight, y: belowToolbar },
    { id: 'bottomLeft', x: nearClosed, y: cornerBottom },
    { id: 'bottomRight', x: cornerRight, y: cornerBottom },
    { id: 'left', x: near, y: middleY },
    { id: 'right', x: area.width - near, y: middleY },
    { id: 'top', x: middleX, y: near },
    // Clear of the home indicator.
    { id: 'bottom', x: middleX, y: area.height - near - insets.bottom },
  ];

  const isOpen = spot in CLOSES_TO && !isDragging;
  const size = {
    width: !isOpen ? CLOSED : isVertical ? THICKNESS : PANEL_LENGTH,
    height: !isOpen ? CLOSED : isVertical ? PANEL_LENGTH : THICKNESS,
  };

  const moveTo = (next: Spot) => {
    setSpot(next);
    setOpenOptions(null);
    if (next in CLOSES_TO) {
      setIsVertical(next === 'left' || next === 'right');
    }
  };

  const { gesture, animatedStyle } = useSnapDrag({
    points: spots,
    index: spots.findIndex(({ id }) => id === spot),
    size,
    onDragStart: () => {
      setIsDragging(true);
      setOpenOptions(null);
    },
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
        <Animated.View entering={ZoomIn.duration(ZOOM_DURATION)} exiting={ZoomOut.duration(150)}>
          <Animated.View style={[size, transition, styles.resizing]}>
            <GlassSurface style={styles.surface}>
              <View style={styles.clip}>
                <Animated.View
                  aria-hidden={!isOpen}
                  style={[
                    styles.layer,
                    // Mostly solid, so writing behind the glass doesn't distract from the tools.
                    { backgroundColor: `${theme.backgroundElement}CC` },
                    !isVertical && styles.horizontal,
                    transition,
                    styles.fading,
                    isOpen ? styles.shown : styles.hidden,
                  ]}>
                  {TOOLS.map(({ id, icon, label }) => {
                    const button = (
                      <ToolButton
                        key={id}
                        icon={icon}
                        label={label}
                        selected={id === tool}
                        onPress={() => {
                          setTool(id);
                          // With a popover open, a tap only closes it: two can't be open at once.
                          setOpenOptions(id === tool && openOptions === null ? id : null);
                        }}
                      />
                    );
                    const popover = {
                      isPresented: openOptions === id,
                      onIsPresentedChange: (isPresented: boolean) =>
                        setOpenOptions(isPresented ? id : null),
                    };
                    switch (id) {
                      case 'pen':
                        return (
                          <PenPopover key={id} {...popover} pen={pen} setPen={setPen}>
                            {button}
                          </PenPopover>
                        );
                      case 'eraser':
                        return (
                          <EraserPopover key={id} {...popover} eraser={eraser} setEraser={setEraser}>
                            {button}
                          </EraserPopover>
                        );
                      default:
                        return button;
                    }
                  })}
                  {/* The color button's place; see below. */}
                  <View style={styles.button} />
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
                  <Pressable
                    role="button"
                    aria-label="Open tools"
                    onPress={() => moveTo(OPENS_AT[spot] ?? spot)}
                    style={styles.closed}>
                    {tool === 'pen' ? (
                      hasZoomedIn && <PenIcon {...pen} color={pen.color ?? theme.text} />
                    ) : (
                      <SymbolView
                        name={TOOLS.find(({ id }) => id === tool)!.icon}
                        size={34}
                        tintColor={theme.text}
                      />
                    )}
                  </Pressable>
                </Animated.View>
              </View>
            </GlassSurface>
            {/* A web view inside glass stops it from rendering as glass, so this one lies on top. It
                stays until its picker has closed. */}
            {(isOpen || isPickerOpen) && (
              <Animated.View
                entering={FadeIn.delay(150).duration(150)}
                aria-hidden={!isOpen}
                style={[
                  styles.color,
                  isVertical
                    ? { left: PANEL_PADDING, top: COLOR_OFFSET }
                    : { left: COLOR_OFFSET, top: PANEL_PADDING },
                  isOpen ? styles.shown : styles.hidden,
                ]}>
                <PenColor
                  isPresented={openOptions === 'color'}
                  onIsPresentedChange={(isPresented) => {
                    setIsPickerOpen(isPresented);
                    // The picker reports closing late, when another popover may already be open.
                    setOpenOptions((open) =>
                      isPresented ? 'color' : open === 'color' ? null : open,
                    );
                  }}
                  closeOther={
                    openOptions !== null && openOptions !== 'color'
                      ? () => setOpenOptions(null)
                      : undefined
                  }
                  pen={pen}
                  setPen={setPen}
                />
              </Animated.View>
            )}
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
    borderRadius: CLOSED / 2,
  },
  clip: {
    flex: 1,
    borderRadius: CLOSED / 2,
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
  color: {
    position: 'absolute',
  },
  closed: {
    flexShrink: 0,
    width: CLOSED,
    height: CLOSED,
    alignItems: 'center',
    justifyContent: 'center',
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
