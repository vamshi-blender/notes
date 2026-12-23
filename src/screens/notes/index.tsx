import { useState } from 'react';
import { StyleSheet } from 'react-native';

import { ThemedView } from '@/components/themed-view';
import { FloatingTools } from '@/screens/notes/floating-tools';
import { HandwritingSheet } from '@/screens/notes/handwriting';
import { NoteCanvas } from '@/screens/notes/note-canvas';
import { NotesToolbar, type NoteAction } from '@/screens/notes/notes-toolbar';
import { shareNote } from '@/screens/notes/share-note';
import { useStrokes } from '@/screens/notes/use-strokes';

export function NotesScreen() {
  const [showTools, setShowTools] = useState(false);
  const [showText, setShowText] = useState(false);
  const { strokes, canUndo, canRedo, add, undo, redo, clear } = useStrokes();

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

  const handleSearch = (_query: string) => {
    // TODO: filter notes by the query.
  };

  return (
    <ThemedView style={styles.container}>
      <NoteCanvas strokes={strokes} onStrokeEnd={add} />
      <NotesToolbar
        canUndo={canUndo}
        canRedo={canRedo}
        canFormat={false}
        hasInk={strokes.length > 0}
        isMarkupActive={showTools}
        onAction={handleAction}
        onShare={(anchor) => shareNote(strokes, anchor)}
        onSearch={handleSearch}
      />
      {showTools && !showText && <FloatingTools />}
      {showText && <HandwritingSheet strokes={strokes} onClose={() => setShowText(false)} />}
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
});
