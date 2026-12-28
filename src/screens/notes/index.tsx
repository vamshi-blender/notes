import { useEffect, useRef, useState } from 'react';
import { StyleSheet, useWindowDimensions } from 'react-native';
import { useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';
import { DEFAULT_ERASER_SIZE, type EraserSetting } from '@/screens/notes/erase-segment';
import { FloatingTools, TOOLBAR_HEIGHT, type ToolId } from '@/screens/notes/floating-tools';
import { HandwritingSheet, useSearch } from '@/screens/notes/handwriting';
import { HistoryPopup } from '@/screens/notes/history-popup';
import { LassoMenu } from '@/screens/notes/lasso-menu';
import { NoteCanvas } from '@/screens/notes/note-canvas';
import { NotesToolbar, type NoteAction } from '@/screens/notes/notes-toolbar';
import { shareNote } from '@/screens/notes/share-note';
import { pagesFor } from '@/screens/notes/stroke-geometry';
import type { PenSetting } from '@/screens/notes/strokes';
import { useLasso } from '@/screens/notes/use-lasso';
import { useStrokes } from '@/screens/notes/use-strokes';

const HISTORY_POPUP_DURATION = 3000;

export function NotesScreen() {
  const [showTools, setShowTools] = useState(false);
  const [showText, setShowText] = useState(false);
  const [tool, setTool] = useState<ToolId>('pen');
  const [eraser, setEraser] = useState<EraserSetting>({ mode: 'pixel', size: DEFAULT_ERASER_SIZE });
  const [pen, setPen] = useState<PenSetting>({ width: 3, opacity: 1 });
  const { strokes, canUndo, canRedo, erase, add, change, undo, redo, clear } = useStrokes();

  const insets = useSafeAreaInsets();
  const [query, setQuery] = useState('');
  const search = useSearch(strokes, query);

  const { height } = useWindowDimensions();
  const scrollY = useSharedValue(0);
  // Shows the first match, once per query so writing with a search open doesn't scroll away.
  const shownQuery = useRef('');
  const firstMatch = search.matches.at(0)?.[1];
  useEffect(() => {
    if (query === '') {
      shownQuery.current = '';
    } else if (firstMatch !== undefined && shownQuery.current !== query) {
      shownQuery.current = query;
      const lowest = (pagesFor(strokes, height) - 1) * height;
      scrollY.set(withTiming(Math.max(0, Math.min(lowest, firstMatch - height / 3))));
    }
  }, [query, firstMatch, strokes, height, scrollY]);

  // Counts the steps while the popup is open, so each one restarts its timer. 0 is closed.
  const [historySteps, setHistorySteps] = useState(0);
  useEffect(() => {
    if (historySteps > 0) {
      const timer = setTimeout(() => setHistorySteps(0), HISTORY_POPUP_DURATION);
      return () => clearTimeout(timer);
    }
  }, [historySteps]);

  const undoWithPopup = () => {
    undo();
    setHistorySteps((steps) => steps + 1);
  };
  const redoWithPopup = () => {
    redo();
    setHistorySteps((steps) => steps + 1);
  };

  const isErasing = showTools && tool === 'eraser';
  const activeEraser = eraser.mode === 'object' ? 'object' : eraser.size;

  const isLasso = showTools && tool === 'lasso';
  const lasso = useLasso(strokes, change, isLasso);
  const chooseTool = (next: ToolId) => {
    setTool(next);
    lasso.deselect();
  };

  const switchPenAndEraser = () => {
    chooseTool(isErasing ? 'pen' : 'eraser');
    // The eraser only works while the tools are showing.
    setShowTools(true);
  };

  const handleAction = (action: NoteAction) => {
    // TODO: handle the other toolbar actions here.
    switch (action) {
      case 'new':
        return clear();
      case 'undo':
        return undo();
      case 'redo':
        return redo();
      case 'recognize':
        return setShowText(true);
      case 'markup':
        return setShowTools((visible) => !visible);
    }
  };

  return (
    <ThemedView style={styles.container}>
      <NoteCanvas scrollY={scrollY} strokes={strokes} matches={search.matches} pen={pen} onStrokeEnd={(path) => add({ ...pen, path })} onErase={erase}
        eraser={isErasing ? activeEraser : null}
        isLasso={isLasso}
        selection={lasso.selection}
        selectionBox={lasso.box}
        onLassoStart={(kind) => (kind === 'loop' ? lasso.deselect() : lasso.startDrag())}
        onLassoLoop={lasso.select}
        onLassoMove={lasso.move}
        onLassoResize={lasso.resize}
        onLassoTap={lasso.tap}
        onTwoFingerTap={switchPenAndEraser}
        onUndo={undoWithPopup}
        onRedo={redoWithPopup} />
      <NotesToolbar
        canUndo={canUndo}
        canRedo={canRedo}
        canFormat={false}
        hasInk={strokes.length > 0}
        isMarkupActive={showTools}
        onAction={handleAction}
        onShare={(anchor) => shareNote(strokes, anchor)}
        onSearch={setQuery}
      />
      {search.message !== '' && historySteps === 0 && (
        <ThemedText style={[styles.searchMessage, { top: insets.top + TOOLBAR_HEIGHT + Spacing.three }]}>
          {search.message}
        </ThemedText>
      )}
      {lasso.menu && !showText && <LassoMenu {...lasso.menu} scrollY={scrollY} style={lasso.style} setStyle={lasso.setStyle} />}
      {historySteps > 0 && (canUndo || canRedo) && (
        <HistoryPopup
          canUndo={canUndo}
          canRedo={canRedo}
          onUndo={undoWithPopup}
          onRedo={redoWithPopup}
        />
      )}
      {showTools && !showText && (
        <FloatingTools
          tool={tool}
          setTool={chooseTool}
          // With ink selected, the color button changes that ink.
          pen={lasso.style ?? pen}
          setPen={lasso.style ? lasso.setStyle : setPen}
          eraser={eraser}
          setEraser={setEraser}
        />
      )}
      {showText && <HandwritingSheet strokes={strokes} onClose={() => setShowText(false)} />}
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  searchMessage: {
    position: 'absolute',
    alignSelf: 'center',
    pointerEvents: 'none',
  },
});
