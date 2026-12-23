import { useState } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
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
  box: Box;
  actions: Action[];
  /** The selected ink's style. Without a selection there's nothing to style. */
  style: PenSetting | null;
  setStyle: (style: PenSetting) => void;
};

/** Actions above the selection, or below it when there's no room above. */
export function LassoMenu({ box, actions, style, setStyle }: LassoMenuProps) {
  const [isStyling, setIsStyling] = useState(false);
  const insets = useSafeAreaInsets();
  const page = useWindowDimensions();

  const center = (box.left + box.right) / 2;
  const left = Math.max(GAP, Math.min(page.width - WIDTH - GAP, center - WIDTH / 2));
  const above = box.top - ACTION_POPUP_HEIGHT - GAP;
  const lowest = page.height - insets.bottom - ACTION_POPUP_HEIGHT - GAP;
  const top =
    above >= insets.top + TOOLBAR_HEIGHT ? Math.min(above, lowest) : Math.min(box.bottom + GAP, lowest);

  return (
    <View style={[styles.area, { left, top }]}>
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
    </View>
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
