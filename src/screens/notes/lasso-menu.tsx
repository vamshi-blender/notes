import { useState } from 'react';
import { StyleSheet, useWindowDimensions } from 'react-native';
import Animated, { useAnimatedStyle, type SharedValue } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Spacing } from '@/constants/theme';
import { ACTION_POPUP_HEIGHT, ActionButton, ActionPopup, type Action } from './action-popup';
import { TOOLBAR_HEIGHT } from './floating-tools';
import type { Box } from './stroke-geometry';
import type { PenSetting } from './strokes';
import { PenPopover } from './tool-popovers';

/** Wide enough for every action, so the menu can be centered without measuring it. */
const WIDTH = 330;
const GAP = Spacing.two;

type LassoMenuProps = {
  /** Where the selection is on the page. */
  box: Box;
  scrollY: SharedValue<number>;
  actions: Action[];
  /** The selected ink's style. Without a selection there's nothing to style. */
  style: PenSetting | null;
  setStyle: (style: PenSetting) => void;
};

/** Actions above the selection, or below it when there's no room above. */
export function LassoMenu({ box, scrollY, actions, style, setStyle }: LassoMenuProps) {
  const [isStyling, setIsStyling] = useState(false);
  const insets = useSafeAreaInsets();
  const page = useWindowDimensions();

  const center = (box.left + box.right) / 2;
  const left = Math.max(GAP, Math.min(page.width - WIDTH - GAP, center - WIDTH / 2));
  const highest = insets.top + TOOLBAR_HEIGHT;
  const lowest = page.height - insets.bottom - ACTION_POPUP_HEIGHT - GAP;
  const position = useAnimatedStyle(() => {
    const above = box.top - scrollY.get() - ACTION_POPUP_HEIGHT - GAP;
    const below = box.bottom - scrollY.get() + GAP;
    return { top: Math.min(above >= highest ? above : below, lowest) };
  });

  return (
    <Animated.View style={[styles.area, { left }, position]}>
      <ActionPopup actions={actions}>
        {style && (
          <PenPopover
            isPresented={isStyling}
            onIsPresentedChange={setIsStyling}
            pen={style}
            setPen={setStyle}>
            <ActionButton title="Style" onPress={() => setIsStyling((open) => !open)} />
          </PenPopover>
        )}
      </ActionPopup>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  area: {
    position: 'absolute',
    width: WIDTH,
    alignItems: 'center',
    pointerEvents: 'box-none',
  },
});
