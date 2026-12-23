import type { PropsWithChildren } from 'react';

import type { EraserSetting } from './erase-segment';
import type { PenSetting } from './strokes';

export type PopoverProps = PropsWithChildren<{
  isPresented: boolean;
  onIsPresentedChange: (isPresented: boolean) => void;
}>;
export type EraserPopoverProps = PopoverProps & {
  eraser: EraserSetting;
  setEraser: (eraser: EraserSetting) => void;
};
type PenProps = { pen: PenSetting; setPen: (pen: PenSetting) => void };
export type PenPopoverProps = PopoverProps & PenProps;
export type PenColorProps = Omit<PopoverProps, 'children'> &
  PenProps & {
    /** Set while another popover is open. A tap then closes it instead of opening the picker. */
    closeOther?: () => void;
  };

/** Fallbacks for platforms without SwiftUI. See tool-popovers.ios.tsx. */
export function EraserPopover({ children }: EraserPopoverProps) {
  return children;
}

export function PenPopover({ children }: PenPopoverProps) {
  return children;
}

export function PenColor(_props: PenColorProps) {
  return null;
}
