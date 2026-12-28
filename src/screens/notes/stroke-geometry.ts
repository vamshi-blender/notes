import { Skia, type SkPath } from '@shopify/react-native-skia';

import type { Stroke } from './strokes';

export type Box = { left: number; top: number; right: number; bottom: number };

/** The area the ink covers, plus a margin. */
export function inkBounds(strokes: Stroke[], margin = 0): Box {
  const box = { left: Infinity, top: Infinity, right: -Infinity, bottom: -Infinity };
  for (const { path, width } of strokes) {
    const bounds = path.getBounds();
    const edge = margin + width / 2;
    box.left = Math.min(box.left, bounds.x - edge);
    box.top = Math.min(box.top, bounds.y - edge);
    box.right = Math.max(box.right, bounds.x + bounds.width + edge);
    box.bottom = Math.max(box.bottom, bounds.y + bounds.height + edge);
  }
  return box;
}

/** How many screens of paper the ink needs. Ink in the last quarter of one asks for another. */
export function pagesFor(strokes: Stroke[], height: number) {
  return Math.max(1, Math.floor(inkBounds(strokes).bottom / height + 0.25) + 1);
}

/** The strokes with more than half their length inside the loop, so it needn't be drawn exactly. */
export function strokesInside(strokes: Stroke[], loop: SkPath) {
  return strokes.filter(({ path }) => {
    const contour = Skia.ContourMeasureIter(path, false, 1).next();
    const length = contour?.length() ?? 0;
    if (!contour || !length) {
      const { x, y } = path.getBounds();
      return loop.contains(x, y);
    }
    const samples = Math.min(100, Math.ceil(length / 4)) + 1;
    let inside = 0;
    for (let i = 0; i < samples; i++) {
      const [{ x, y }] = contour.getPosTan((length * i) / (samples - 1));
      inside += loop.contains(x, y) ? 1 : 0;
    }
    return inside > samples / 2;
  });
}

/** Scales the ink, thickness included, away from or towards a fixed point. */
export function scaleStroke(stroke: Stroke, scale: number, x: number, y: number): Stroke {
  const matrix = [scale, 0, x * (1 - scale), 0, scale, y * (1 - scale), 0, 0, 1];
  return {
    ...stroke,
    width: stroke.width * scale,
    path: Skia.PathBuilder.MakeFromPath(stroke.path).transform(matrix).build(),
  };
}

export function moveStroke(stroke: Stroke, dx: number, dy: number): Stroke {
  return { ...stroke, path: Skia.PathBuilder.MakeFromPath(stroke.path).offset(dx, dy).build() };
}
