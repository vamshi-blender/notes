// Run: node src/screens/notes/erase-segment.test.mjs
import assert from 'node:assert/strict';
import { createRequire, registerHooks } from 'node:module';

const require = createRequire(import.meta.url);
const CanvasKit = await require('canvaskit-wasm/bin/full/canvaskit')();
const { JsiSkApi } = require('@shopify/react-native-skia/lib/commonjs/skia/web');
const Skia = (globalThis.testSkia = JsiSkApi(CanvasKit));
// The package entry needs React Native, so give the eraser only Skia's web build.
registerHooks({
  resolve: (id, context, next) =>
    id === '@shopify/react-native-skia'
      ? { url: 'data:text/javascript,export const Skia = globalThis.testSkia', shortCircuit: true }
      : next(id, context),
});
const { eraseSegment } = await import('./erase-segment.ts');

const pen = (path, width = 3) => ({ path, width, opacity: 0.5 });
const line = (y, width) => pen(Skia.PathBuilder.Make().moveTo(0, y).lineTo(100, y).build(), width);
const at = (x, y) => ({ x, y });
const near = (actual, expected) => assert.ok(Math.abs(actual - expected) < 0.1, `${actual} ≠ ${expected}`);
const a = line(0);
const b = line(50);
const page = [a, b];

// A miss keeps the same array, so it adds no undo step.
assert.equal(eraseSegment(page, 12, at(50, 25), at(50, 25)), page);

// The pixel eraser cuts out only the circle and leaves the other stroke alone.
const cut = eraseSegment(page, 12, at(50, 0), at(50, 0));
assert.equal(cut.length, 3);
assert.equal(cut[2], b);
// The path stops half a pen width early, so the ink's round end meets the circle.
near(cut[0].path.getBounds().width, 50 - 12 - 1.5);
near(cut[1].path.getBounds().x, 50 + 12 + 1.5);
assert.equal(cut[0].width, 3);
assert.equal(cut[0].opacity, 0.5);

// Thick ink is hit at its edge, and its gap is just as wide.
const thick = eraseSegment([line(0, 12)], 12, at(50, 17), at(50, 17));
assert.equal(thick.length, 2);
near(eraseSegment([line(0, 12)], 12, at(50, 0), at(50, 0))[0].path.getBounds().width, 50 - 12 - 6);

// A smaller size cuts a smaller gap.
near(eraseSegment([a], 4, at(50, 0), at(50, 0))[0].path.getBounds().width, 50 - 4 - 1.5);

// A fast swipe erases what it crossed between samples.
assert.equal(eraseSegment(page, 12, at(50, -40), at(50, 90)).length, 4);

// Trimming an end leaves one piece; covering the stroke leaves none.
assert.equal(eraseSegment([a], 12, at(0, 0), at(0, 0)).length, 1);
assert.equal(eraseSegment([a], 12, at(0, 0), at(100, 0)).length, 0);

// The object eraser removes everything left of that stroke, even after it was cut.
assert.deepEqual(eraseSegment(page, 'object', at(50, 0), at(50, 0)), [b]);
assert.deepEqual(eraseSegment(cut, 'object', at(10, 0), at(10, 0)), [b]);

// A tapped dot has no length but can still be erased, in both modes.
const dot = pen(Skia.PathBuilder.Make().moveTo(5, 5).lineTo(5, 5).build());
assert.equal(eraseSegment([dot], 12, at(5, 5), at(5, 5)).length, 0);
assert.equal(eraseSegment([dot], 'object', at(5, 5), at(5, 5)).length, 0);

// Pencil strokes are curves.
const curve = pen(Skia.PathBuilder.Make().moveTo(0, 0).quadTo(50, 100, 100, 0).lineTo(100, 0).build());
assert.equal(eraseSegment([curve], 12, at(50, 50), at(50, 50)).length, 2);

// The lasso.
const { inkBounds, moveStroke, scaleStroke, strokesInside } = await import('./stroke-geometry.ts');
const box = (l, t, r, b) =>
  Skia.PathBuilder.Make().moveTo(l, t).lineTo(r, t).lineTo(r, b).lineTo(l, b).build();
assert.deepEqual(strokesInside(page, box(-10, -10, 110, 10)), [a]);
assert.deepEqual(strokesInside(page, box(-10, -10, 110, 60)), page);
// Mostly inside counts; mostly outside doesn't.
assert.deepEqual(strokesInside([a], box(-10, -10, 70, 10)), [a]);
assert.deepEqual(strokesInside([a], box(-10, -10, 30, 10)), []);
assert.deepEqual(strokesInside([dot], box(0, 0, 10, 10)), [dot]);
assert.deepEqual(strokesInside([dot], box(20, 20, 30, 30)), []);
const moved = moveStroke(a, 10, 20);
assert.deepEqual(inkBounds([moved]), { left: 8.5, top: 18.5, right: 111.5, bottom: 21.5 });
assert.equal(moved.opacity, a.opacity);
// Scaling keeps the fixed corner in place and thickens the ink with it.
const scaled = scaleStroke(b, 2, 0, 50);
assert.deepEqual(inkBounds([scaled]), { left: -3, top: 47, right: 203, bottom: 53 });
assert.equal(scaled.width, 6);
// The original stays put, so undo can bring it back.
assert.equal(a.path.getBounds().y, 0);

const { pagesFor } = await import('./stroke-geometry.ts');
assert.deepEqual([[], [line(700)], [line(760)], [line(1700)], [line(1760)]].map((ink) => pagesFor(ink, 1000)), [1, 1, 2, 2, 3]);

console.log('eraser and lasso ok');
