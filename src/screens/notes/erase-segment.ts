import { Skia, type SkPoint } from '@shopify/react-native-skia';

import type { Stroke } from './strokes';

/** Radii of the pixel eraser. */
export const ERASER_SIZES = [10, 20, 32, 40, 48];
export const DEFAULT_ERASER_SIZE = 32;
/** The size is kept while the object eraser is on, for switching back. */
export type EraserSetting = { mode: 'pixel' | 'object'; size: number };
/** A pixel eraser's radius, or 'object' to erase whole strokes. */
export type Eraser = number | 'object';
export const eraserRadius = (eraser: Eraser) => (eraser === 'object' ? 12 : eraser);
export type EraseSegment = (eraser: Eraser, from: SkPoint, to: SkPoint, gesture: number) => void;

// Which stroke a cut piece came from, so the whole-stroke eraser removes all its pieces.
const originals = new WeakMap<Stroke, Stroke>();

export function eraseSegment(strokes: Stroke[], eraser: Eraser, from: SkPoint, to: SkPoint) {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const lengthSquared = dx * dx + dy * dy;
  function distance(point: SkPoint) {
    const along = lengthSquared
      ? Math.max(0, Math.min(1, ((point.x - from.x) * dx + (point.y - from.y) * dy) / lengthSquared))
      : 0;
    return Math.hypot(point.x - from.x - along * dx, point.y - from.y - along * dy);
  }

  const removed = new Set<Stroke>();
  const result = strokes.flatMap((stroke) => {
    const { path } = stroke;
    // Measured to the edge of the ink, so a cut end's round cap stops at the circle.
    const radius = eraserRadius(eraser) + stroke.width / 2;
    const clearance = (point: SkPoint) => distance(point) - radius;
    const bounds = path.getBounds();
    if (bounds.x > Math.max(from.x, to.x) + radius || bounds.x + bounds.width < Math.min(from.x, to.x) - radius ||
        bounds.y > Math.max(from.y, to.y) + radius || bounds.y + bounds.height < Math.min(from.y, to.y) - radius) {
      return [stroke];
    }
    const contour = Skia.ContourMeasureIter(path, false, 1).next();
    const length = contour?.length() ?? 0;
    const original = originals.get(stroke) ?? stroke;
    if (!contour || !length) {
      if (clearance(bounds) > 0) return [stroke];
      removed.add(original);
      return [];
    }

    const pieces: Stroke[] = [];
    let start = 0;
    let offset = 0;
    let gap = clearance(contour.getPosTan(0)[0]);
    let hit = gap <= 0;
    function keep(end: number) {
      if (end <= start) return;
      const piece = { ...stroke, path: contour!.getSegment(start, end, true) };
      originals.set(piece, original);
      pieces.push(piece);
    }
    while (offset < length && !(hit && eraser === 'object')) {
      // Clearance bounds how far along the curve we can travel before crossing the eraser.
      const next = Math.min(length, offset + Math.max(0.5, Math.abs(gap)));
      const nextGap = clearance(contour.getPosTan(next)[0]);
      if ((gap > 0) !== (nextGap > 0)) {
        const crossing = offset + (next - offset) * gap / (gap - nextGap);
        if (gap > 0) keep(crossing);
        else start = crossing;
      }
      hit ||= nextGap <= 0;
      offset = next;
      gap = nextGap;
    }
    if (!hit) return [stroke];
    removed.add(original);
    if (eraser !== 'object' && gap > 0) keep(length);
    return pieces;
  });
  if (!removed.size) return strokes;
  return eraser === 'object' ? strokes.filter(stroke => !removed.has(originals.get(stroke) ?? stroke)) : result;
}
