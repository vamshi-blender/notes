import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Spacing } from '@/constants/theme';
import { ActionPopup } from './action-popup';
import { TOOLBAR_HEIGHT } from './floating-tools';

type HistoryPopupProps = {
  canUndo: boolean;
  canRedo: boolean;
  onUndo: () => void;
  onRedo: () => void;
};

/** Undo and redo buttons shown for a moment after an undo or redo gesture. */
export function HistoryPopup({ canUndo, canRedo, onUndo, onRedo }: HistoryPopupProps) {
  const insets = useSafeAreaInsets();

  return (
    <View style={[styles.area, { top: insets.top + TOOLBAR_HEIGHT + Spacing.three }]}>
      <ActionPopup
        actions={[
          { title: 'Undo', disabled: !canUndo, onPress: onUndo },
          { title: 'Redo', disabled: !canRedo, onPress: onRedo },
        ]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  area: {
    position: 'absolute',
    left: 0,
    right: 0,
    alignItems: 'center',
    pointerEvents: 'box-none',
  },
});
