import { Host } from '@expo/ui';
import {
  Button,
  Circle,
  HStack,
  Image,
  Picker,
  Popover,
  RNHostView,
  Rectangle,
  Text,
  VStack,
  ZStack,
} from '@expo/ui/swift-ui';
import {
  accessibilityAddTraits,
  accessibilityHidden,
  accessibilityLabel,
  animation,
  Animation,
  buttonStyle,
  clipShape,
  contentShape,
  foregroundStyle,
  frame,
  glassEffect,
  monospacedDigit,
  offset,
  opacity,
  padding,
  pickerStyle,
  scaleEffect,
  shadow,
  shapes,
  tag,
} from '@expo/ui/swift-ui/modifiers';
import { Canvas, Path } from '@shopify/react-native-skia';
import { isLiquidGlassAvailable } from 'expo-glass-effect';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, View, type GestureResponderEvent } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';
import { WebView, type WebViewMessageEvent } from 'react-native-webview';

import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { COLOR_INPUT_HTML } from './color-input';
import { ERASER_SIZES, type EraserSetting } from './erase-segment';
import { PEN_SQUIGGLES } from './pen-squiggles';
import { PEN_SIZES } from './strokes';
import type { EraserPopoverProps, PenColorProps, PenPopoverProps, PopoverProps } from './tool-popovers';

const TARGET = 44;
const WIDTH = TARGET * 5;

/** Popover on the eraser button: a pixel/object switch, with five sizes for the pixel eraser. */
export function EraserPopover({ eraser, setEraser, ...popover }: EraserPopoverProps) {
  return (
    <ToolPopover
      {...popover}
      content={
        <>
          <Picker
            label="Eraser type"
            selection={eraser.mode}
            onSelectionChange={(mode: EraserSetting['mode']) => setEraser({ ...eraser, mode })}
            modifiers={[pickerStyle('segmented')]}>
            <Text modifiers={[tag('pixel')]}>Pixel</Text>
            <Text modifiers={[tag('object')]}>Object</Text>
          </Picker>
          {eraser.mode === 'object' ? (
            <Button
              onPress={() => popover.onIsPresentedChange(false)}
              modifiers={[buttonStyle('plain'), accessibilityLabel('Use object eraser')]}>
              <Image
                systemName="xmark"
                modifiers={[
                  frame({ width: TARGET, height: TARGET }),
                  contentShape(shapes.rectangle()),
                ]}
              />
            </Button>
          ) : (
            <SizeRow
              sizes={ERASER_SIZES}
              selected={eraser.size}
              onSelect={(size) => {
                setEraser({ ...eraser, size });
                popover.onIsPresentedChange(false);
              }}
            />
          )}
        </>
      }
    />
  );
}

/** Popover on the pen button: a row of sizes above an opacity scale. Stays open to set both. */
export function PenPopover({ pen, setPen, ...popover }: PenPopoverProps) {
  const theme = useTheme();
  return (
    <ToolPopover
      {...popover}
      content={
        <>
          <PenSizeRow selected={pen.width} onSelect={(width) => setPen({ ...pen, width })} />
          <OpacityScale
            color={pen.color ?? theme.text}
            value={pen.opacity}
            onChange={(value) => setPen({ ...pen, opacity: value })}
          />
        </>
      }
    />
  );
}

/** The iOS color picker, in a popover on its button. Shares its opacity with the pen popover. */
export function PenColor({ pen, setPen, isPresented, onIsPresentedChange, closeOther }: PenColorProps) {
  const theme = useTheme();
  const web = useRef<WebView<object>>(null);
  const alpha = Math.round(pen.opacity * 255).toString(16).padStart(2, '0');
  const showColor = `setColor('${pen.color ?? theme.text}${alpha}'); true;`;

  useEffect(() => {
    web.current?.injectJavaScript(showColor);
  }, [showColor]);

  useEffect(() => {
    if (!isPresented) {
      web.current?.injectJavaScript('input.blur(); true;');
    }
  }, [isPresented]);

  const handleMessage = ({ nativeEvent }: WebViewMessageEvent) => {
    const message: { color?: string; isPresented?: boolean } = JSON.parse(nativeEvent.data);
    if (message.isPresented !== undefined) {
      onIsPresentedChange(message.isPresented);
    }
    if (message.color) {
      const color = message.color.slice(0, 7);
      // Before iOS 18.4 the picker has no opacity, so keep the pen's.
      const picked = message.color.slice(7);
      setPen({
        ...pen,
        // Picking the theme's own ink color keeps following the theme.
        color: color === theme.text.toLowerCase() ? undefined : color,
        opacity: picked ? Math.max(MIN_OPACITY, parseInt(picked, 16) / 255) : pen.opacity,
      });
    }
  };

  return (
    <View style={styles.color}>
      {/* The type argument works around the library's default, which rejects every prop. */}
      <WebView<object>
        ref={web}
        source={{ html: COLOR_INPUT_HTML }}
        originWhitelist={['*']}
        onLoadEnd={() => web.current?.injectJavaScript(showColor)}
        onContentProcessDidTerminate={() => web.current?.reload()}
        onMessage={handleMessage}
        scrollEnabled={false}
        textInteractionEnabled={false}
        hideKeyboardAccessoryView
        style={styles.web}
      />
      {closeOther && (
        <Pressable
          role="button"
          aria-label="Close options"
          onPress={closeOther}
          style={StyleSheet.absoluteFill}
        />
      )}
    </View>
  );
}

function ToolPopover({
  isPresented,
  onIsPresentedChange,
  content,
  children,
}: PopoverProps & { content: ReactNode }) {
  return (
    <View>
      {/* Only an anchor for the arrow; touches go to the button on top of it. */}
      <Host style={[StyleSheet.absoluteFill, styles.anchor]}>
        <Popover isPresented={isPresented} onIsPresentedChange={onIsPresentedChange}>
          <Popover.Trigger>
            <Rectangle modifiers={[foregroundStyle('transparent')]} />
          </Popover.Trigger>
          <Popover.Content>
            <VStack
              spacing={Spacing.three}
              modifiers={[frame({ width: WIDTH }), padding({ all: Spacing.three })]}>
              {content}
            </VStack>
          </Popover.Content>
        </Popover>
      </Host>
      {children}
    </View>
  );
}

type SizeRowProps = { sizes: number[]; selected: number; onSelect: (size: number) => void };

/** Sizes as pen strokes from thin to thick. SwiftUI can't draw paths from here, so Skia does. */
function PenSizeRow({ selected, onSelect }: Omit<SizeRowProps, 'sizes'>) {
  const theme = useTheme();
  return (
    <RNHostView matchContents>
      <View style={styles.squiggles}>
        {PEN_SIZES.map((size, index) => (
          <Pressable
            key={size}
            role="button"
            aria-label={`Size ${index + 1} of ${PEN_SIZES.length}`}
            aria-selected={size === selected}
            onPress={() => onSelect(size)}
            style={styles.squiggleButton}>
            <View
              style={[styles.squiggle, size === selected && { backgroundColor: theme.text }]}>
              <Canvas style={StyleSheet.absoluteFill}>
                <Path
                  path={PEN_SQUIGGLES[index]}
                  color={size === selected ? theme.background : theme.text}
                />
              </Canvas>
            </View>
          </Pressable>
        ))}
      </View>
    </RNHostView>
  );
}

function SizeRow({ sizes, selected, onSelect }: SizeRowProps) {
  return (
    <HStack spacing={0}>
      {sizes.map((size, index) => (
        <Button
          key={size}
          onPress={() => onSelect(size)}
          modifiers={[
            buttonStyle('plain'),
            accessibilityLabel(`Size ${index + 1} of ${sizes.length}`),
            ...(size === selected ? [accessibilityAddTraits(['isSelected'])] : []),
          ]}>
          <Image
            systemName={size === selected ? 'circle.fill' : 'circle'}
            size={12 + index * 6}
            modifiers={[frame({ width: TARGET, height: TARGET }), contentShape(shapes.rectangle())]}
          />
        </Button>
      ))}
    </HStack>
  );
}

const TRACK_WIDTH = 160;
const TRACK_HEIGHT = 30;
const SQUARE = TRACK_HEIGHT / 2;
/** Fainter ink than this is too hard to see, and to find again. */
const MIN_OPACITY = 0.1;
const GLASS_OPACITY = 1;

type OpacityScaleProps = { color: string; value: number; onChange: (value: number) => void };

/**
 * Looks like the opacity slider in the iOS color picker, which isn't available on its own.
 * A clear view on top handles touches: a tap or drag anywhere on the track sets the value.
 */
function OpacityScale({ color, value, onChange }: OpacityScaleProps) {
  const reducedMotion = useReducedMotion();
  const [isDragging, setIsDragging] = useState(false);
  // Like the system slider, the thumb is glass while it's held. Before iOS 26 it stays solid.
  const isGlass = isDragging && isLiquidGlassAvailable();
  const progress = (value - MIN_OPACITY) / (1 - MIN_OPACITY);
  const percent = `${Math.round(value * 100)}%`;

  const change = (next: number) =>
    onChange(Math.min(1, Math.max(MIN_OPACITY, Math.round(next * 100) / 100)));
  const handleTouch = ({ nativeEvent }: GestureResponderEvent) => {
    const position = (nativeEvent.locationX - TRACK_HEIGHT / 2) / (TRACK_WIDTH - TRACK_HEIGHT);
    change(MIN_OPACITY + position * (1 - MIN_OPACITY));
  };

  return (
    <HStack spacing={Spacing.two}>
      <ZStack alignment="leading" modifiers={[frame({ width: TRACK_WIDTH, height: TARGET })]}>
        <ZStack
          alignment="leading"
          modifiers={[
            frame({ width: TRACK_WIDTH, height: TRACK_HEIGHT }),
            clipShape('capsule'),
            accessibilityHidden(true),
          ]}>
          <Rectangle modifiers={[foregroundStyle('#FFFFFF')]} />
          {Array.from({ length: Math.ceil(TRACK_WIDTH / SQUARE) }, (_, column) => (
            <Rectangle
              key={column}
              modifiers={[
                foregroundStyle('#CCCCCC'),
                frame({ width: SQUARE, height: SQUARE }),
                offset({ x: column * SQUARE, y: (column % 2 ? 0.5 : -0.5) * SQUARE }),
              ]}
            />
          ))}
          <Rectangle
            modifiers={[
              foregroundStyle({
                type: 'linearGradient',
                colors: [`${color}1A`, color],
                startPoint: { x: 0, y: 0.5 },
                endPoint: { x: 1, y: 0.5 },
              }),
            ]}
          />
        </ZStack>
        <ZStack
          modifiers={[
            frame({ width: TRACK_HEIGHT, height: TRACK_HEIGHT }),
            scaleEffect(isGlass && !reducedMotion ? 1.4 : 1),
            animation(Animation.spring({ duration: 0.3 }), isGlass),
            offset({ x: progress * (TRACK_WIDTH - TRACK_HEIGHT) }),
            accessibilityHidden(true),
          ]}>
          <Circle
            modifiers={[
              foregroundStyle('#FFFFFF'),
              shadow({ radius: 2, color: '#00000066' }),
              opacity(isGlass ? 0 : 1),
            ]}
          />
          <Circle
            modifiers={[foregroundStyle(color), padding({ all: 3 }), opacity(isGlass ? 0 : value)]}
          />
          <Circle
            modifiers={[
              foregroundStyle('transparent'),
              glassEffect({ glass: { variant: isGlass ? 'clear' : 'identity' }, shape: 'circle' }),
              // Even the clearest system glass is a little cloudy.
              opacity(GLASS_OPACITY),
            ]}
          />
        </ZStack>
        <RNHostView matchContents>
          <View
            accessible
            role="slider"
            aria-label="Opacity"
            aria-valuetext={percent}
            accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
            onAccessibilityAction={({ nativeEvent: { actionName } }) =>
              change(value + (actionName === 'increment' ? 0.1 : -0.1))
            }
            onStartShouldSetResponder={() => true}
            onResponderTerminationRequest={() => false}
            onResponderGrant={(event) => {
              setIsDragging(true);
              handleTouch(event);
            }}
            onResponderMove={handleTouch}
            onResponderRelease={() => setIsDragging(false)}
            onResponderTerminate={() => setIsDragging(false)}
            style={styles.track}
          />
        </RNHostView>
      </ZStack>
      <Text modifiers={[monospacedDigit(), frame({ width: 52 }), accessibilityHidden(true)]}>
        {percent}
      </Text>
    </HStack>
  );
}

const styles = StyleSheet.create({
  anchor: { pointerEvents: 'none' },
  color: { width: 48, height: 48 },
  web: { backgroundColor: 'transparent' },
  squiggles: { flexDirection: 'row', width: WIDTH, height: TARGET },
  squiggleButton: { width: TARGET, height: TARGET, alignItems: 'center', justifyContent: 'center' },
  squiggle: { width: 38, height: 38, borderRadius: 10, borderCurve: 'continuous', overflow: 'hidden' },
  track: { width: TRACK_WIDTH, height: TARGET },
});
