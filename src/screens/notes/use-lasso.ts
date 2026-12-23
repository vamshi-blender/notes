import type { SkPath } from '@shopify/react-native-skia';
import { useMemo, useState } from 'react';

import { inkBounds, moveStroke, scaleStroke, strokesInside, type Box } from './stroke-geometry';
import type { PenSetting, Stroke } from './strokes';

/** Room around the selected ink, which also makes small ink easier to grab. */
const MARGIN = 12;
/** A loop smaller than this is a tap. */
const TAP_SIZE = 10;
const PASTE_OFFSET = 24;

/** What the lasso has selected, and what can be done with it. */
export function useLasso(
  strokes: Stroke[],
  change: (update: (strokes: Stroke[]) => Stroke[], gesture?: string) => void,
  isActive: boolean,
) {
  // Paths, as they stay the same when a stroke's style changes.
  const [picked, setPicked] = useState<{ id: number; paths: SkPath[] }>({ id: 0, paths: [] });
  const [copied, setCopied] = useState<Stroke[]>([]);
  // Where the page was tapped, to paste there.
  const [tapped, setTapped] = useState<{ x: number; y: number } | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  const pick = (next: Stroke[]) =>
    setPicked(({ id }) => ({ id: id + 1, paths: next.map(({ path }) => path) }));

  // Undo, redo and the eraser can take selected strokes off the page.
  const selection = useMemo(
    () => (isActive ? strokes.filter(({ path }) => picked.paths.includes(path)) : []),
    [isActive, picked, strokes],
  );
  const hasSelection = selection.length > 0;
  const box = hasSelection ? inkBounds(selection, MARGIN) : null;

  const deselect = () => {
    pick([]);
    setTapped(null);
  };

  const tap = (x: number, y: number) => {
    pick([]);
    setTapped({ x, y });
  };

  const select = (loop: SkPath) => {
    const { x, y, width, height } = loop.getBounds();
    if (width < TAP_SIZE && height < TAP_SIZE) {
      tap(x, y);
    } else {
      pick(strokesInside(strokes, loop));
      setTapped(null);
    }
  };

  const replace = (next: Stroke[]) => {
    change((all) => all.map((stroke) => next[selection.indexOf(stroke)] ?? stroke));
    pick(next);
  };

  const move = (dx: number, dy: number) => {
    setIsDragging(false);
    if (dx !== 0 || dy !== 0) {
      replace(selection.map((stroke) => moveStroke(stroke, dx, dy)));
    }
  };

  const resize = (scale: number, fixedX: number, fixedY: number) => {
    setIsDragging(false);
    if (scale !== 1) {
      replace(selection.map((stroke) => scaleStroke(stroke, scale, fixedX, fixedY)));
    }
  };

  const first = selection.at(0);
  const style: PenSetting | null = first
    ? {
        color: first.color,
        opacity: first.opacity,
        // 0 matches no size, so with mixed widths any size can be picked.
        width: selection.every(({ width }) => width === first.width) ? first.width : 0,
      }
    : null;

  /** Applies only what differs from `style`, so ink in mixed styles keeps the rest. */
  const setStyle = (next: PenSetting) => {
    if (!style) {
      return;
    }
    const changes: Partial<PenSetting> = {};
    if (next.width !== style.width) {
      changes.width = next.width;
    }
    // The color picker rounds opacity to 255 steps.
    if (Math.abs(next.opacity - style.opacity) > 1 / 255) {
      changes.opacity = next.opacity;
    }
    if (next.color !== style.color) {
      changes.color = next.color;
    }
    const changed = Object.keys(changes);
    if (changed.length > 0) {
      change(
        (all) =>
          all.map((stroke) =>
            picked.paths.includes(stroke.path) ? { ...stroke, ...changes } : stroke,
          ),
        // Dragging a slider is one undo step.
        `${picked.id} ${changed}`,
      );
    }
  };

  const remove = () => {
    change((all) => all.filter((stroke) => !selection.includes(stroke)));
    deselect();
  };

  const paste = () => {
    const { left, top, right, bottom } = inkBounds(copied);
    const at = hasSelection ? null : tapped;
    const dx = at ? at.x - (left + right) / 2 : PASTE_OFFSET;
    const dy = at ? at.y - (top + bottom) / 2 : PASTE_OFFSET;
    const pasted = copied.map((stroke) => moveStroke(stroke, dx, dy));
    change((all) => [...all, ...pasted]);
    pick(pasted);
    setTapped(null);
    // So pasting again lands beside this copy, not on top of it.
    setCopied(pasted);
  };

  const pasteAction = copied.length > 0 ? [{ title: 'Paste', onPress: paste }] : [];
  let menu: { box: Box; actions: { title: string; onPress: () => void }[] } | null = null;
  if (box && !isDragging) {
    menu = {
      box,
      actions: [
        { title: 'Copy', onPress: () => setCopied(selection) },
        ...pasteAction,
        { title: 'Delete', onPress: remove },
      ],
    };
  } else if (isActive && !hasSelection && tapped && pasteAction.length > 0) {
    const { x, y } = tapped;
    menu = { box: { left: x, top: y, right: x, bottom: y }, actions: pasteAction };
  }

  return {
    selection,
    box,
    menu,
    style,
    setStyle,
    deselect,
    select,
    tap,
    startDrag: () => setIsDragging(true),
    move,
    resize,
  };
}
