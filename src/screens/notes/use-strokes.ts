import { useState } from 'react';

import { eraseSegment, type EraseSegment } from './erase-segment';
import type { Stroke } from './strokes';

type Edit = { kind: 'draw'; stroke: Stroke } | { kind: 'change'; gesture?: number | string; before: Stroke[]; after: Stroke[] };
type History = { strokes: Stroke[]; past: Edit[]; future: Edit[] };
const EMPTY: History = { strokes: [], past: [], future: [] };

/** The strokes on the page, with undo and redo. One eraser drag is one undo step. */
export function useStrokes() {
  const [history, setHistory] = useState(EMPTY);
  /** Changes that follow each other with the same gesture are one undo step. */
  const change = (update: (strokes: Stroke[]) => Stroke[], gesture?: number | string) => setHistory(current => {
    const strokes = update(current.strokes);
    if (strokes === current.strokes) return current;
    const last = current.past.at(-1);
    const continuing = gesture !== undefined && last?.kind === 'change' && last.gesture === gesture;
    const past = continuing ? current.past.slice(0, -1) : current.past;
    const before = continuing ? last.before : current.strokes;
    return { strokes, past: [...past, { kind: 'change', gesture, before, after: strokes }], future: [] };
  });
  const erase: EraseSegment = (eraser, from, to, gesture) =>
    change(strokes => eraseSegment(strokes, eraser, from, to), gesture);
  return {
    strokes: history.strokes,
    canUndo: history.past.length > 0,
    canRedo: history.future.length > 0,
    erase,
    add: (stroke: Stroke) => setHistory(current => ({
      strokes: [...current.strokes, stroke], past: [...current.past, { kind: 'draw', stroke }], future: [],
    })),
    change,
    undo: () => setHistory(current => {
      const edit = current.past.at(-1);
      if (!edit) return current;
      return {
        strokes: edit.kind === 'draw' ? current.strokes.slice(0, -1) : edit.before,
        past: current.past.slice(0, -1), future: [...current.future, edit],
      };
    }),
    redo: () => setHistory(current => {
      const edit = current.future.at(-1);
      if (!edit) return current;
      return {
        strokes: edit.kind === 'draw' ? [...current.strokes, edit.stroke] : edit.after,
        past: [...current.past, edit], future: current.future.slice(0, -1),
      };
    }),
    clear: () => setHistory(EMPTY),
  };
}
