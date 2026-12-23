import type { SkPath } from '@shopify/react-native-skia';
import { useState } from 'react';

type History = { strokes: SkPath[]; undone: SkPath[] };

const EMPTY: History = { strokes: [], undone: [] };

/** The strokes on the page, with undo and redo. */
export function useStrokes() {
  const [{ strokes, undone }, setHistory] = useState(EMPTY);

  return {
    strokes,
    canUndo: strokes.length > 0,
    canRedo: undone.length > 0,
    add: (stroke: SkPath) =>
      setHistory((history) => ({ strokes: [...history.strokes, stroke], undone: [] })),
    undo: () =>
      setHistory((history) => ({
        strokes: history.strokes.slice(0, -1),
        undone: [...history.undone, ...history.strokes.slice(-1)],
      })),
    redo: () =>
      setHistory((history) => ({
        strokes: [...history.strokes, ...history.undone.slice(-1)],
        undone: history.undone.slice(0, -1),
      })),
    clear: () => setHistory(EMPTY),
  };
}
