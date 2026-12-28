import type { SkPath } from '@shopify/react-native-skia';
import { requireOptionalNativeModule } from 'expo';
import { Image } from 'expo-image';
import { useEffect, useState } from 'react';
import { AccessibilityInfo, ActivityIndicator, Button, Modal, ScrollView, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { findMatches, readInk, type InkText } from './search-ink';
import { renderNote } from './share-note';
import type { Stroke } from './strokes';

const handwriting = requireOptionalNativeModule<{
  isSupported: boolean;
  recognize(lines: number[][]): Promise<string | null>;
}>('Handwriting');

// NoteCanvas stores each Pencil sample as a quadratic control point and ends with a line.
function pencilSamples(path: SkPath) {
  const line: number[] = [];
  for (const [, x, y] of path.toCmds()) {
    if (line.at(-2) !== x || line.at(-1) !== y) {
      line.push(x, y);
    }
  }
  return line;
}

/** Finds the text in the ink. Each match is [x, y, width, height] on the page. */
export function useSearch(strokes: Stroke[], text: string) {
  const isSearching = text.trim() !== '';
  // Without lines, the ink couldn't be read.
  const [read, setRead] = useState<{ strokes: Stroke[]; lines?: InkText[] }>();

  useEffect(() => {
    if (!isSearching) {
      return;
    }
    let active = true;
    // Wait for a pause in writing. Typing doesn't read the ink again.
    const timer = setTimeout(async () => {
      let lines: InkText[] | undefined;
      try {
        lines = await readInk(strokes.map(({ path }) => pencilSamples(path)));
      } catch (error) {
        console.warn('Could not search the note', error);
      }
      if (active) {
        setRead({ strokes, lines });
      }
    }, 500);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [strokes, isSearching]);

  // Matches for older ink would be in the wrong place.
  const current = read?.strokes === strokes ? read : undefined;
  const matches = current?.lines ? findMatches(current.lines, text) : [];
  let message = '';
  if (isSearching && !current) {
    message = 'Searching…';
  } else if (isSearching && !current?.lines) {
    message = 'Couldn’t search. Check your connection.';
  } else if (isSearching) {
    message = matches.length === 0 ? 'No matches' : matches.length === 1 ? '1 match' : `${matches.length} matches`;
  }

  useEffect(() => {
    if (message) {
      AccessibilityInfo.announceForAccessibility(message);
    }
  }, [message]);

  return { matches, message };
}

type SelectionImage = {
  strokes: Stroke[];
  uri: string;
  frame: { left: number; top: number; width: number; height: number };
};

type LiveTextLayerProps = {
  strokes: Stroke[];
  /** Called with the strokes whose image is on screen, and with nothing when it goes away. */
  onShow: (strokes?: Stroke[]) => void;
};

export function LiveTextLayer({ strokes, onShow }: LiveTextLayerProps) {
  const theme = useTheme();
  const [selection, setSelection] = useState<SelectionImage>();

  useEffect(() => {
    let active = true;
    // Wait for a pause so rapid Pencil strokes don't each trigger image analysis.
    const timer = setTimeout(async () => {
      try {
        const { image, frame } = await renderNote(strokes, true, theme);
        if (active) {
          setSelection({ strokes, frame, uri: `data:image/png;base64,${image.encodeToBase64()}` });
        }
      } catch (error) {
        console.warn('Could not prepare Live Text', error);
      }
    }, 800);
    return () => {
      active = false;
      clearTimeout(timer);
      onShow(undefined);
    };
  }, [strokes, theme, onShow]);

  if (selection?.strokes !== strokes) {
    return null;
  }
  return (
    <Image
      source={selection.uri}
      style={[styles.selection, selection.frame]}
      onDisplay={() => onShow(strokes)}
      contentFit="fill"
      cachePolicy="none"
      enableLiveTextInteraction
    />
  );
}

export function HandwritingSheet({ strokes, onClose }: { strokes: Stroke[]; onClose: () => void }) {
  const [result, setResult] = useState<string>();
  const [preview, setPreview] = useState<string>();

  useEffect(() => {
    let active = true;
    async function recognize() {
      setResult(undefined);
      setPreview(undefined);
      try {
        if (!handwriting?.isSupported) {
          const { image } = await renderNote(
            // Solid black ink, as faint or pale ink may not be recognized.
            strokes.map((stroke) => ({ ...stroke, opacity: 1, color: undefined })),
            true,
          );
          if (active) {
            setPreview(`data:image/png;base64,${image.encodeToBase64()}`);
          }
          return;
        }
        const text = await handwriting.recognize(strokes.map(({ path }) => pencilSamples(path)));
        if (active) {
          setResult(text?.trim() || 'No handwriting recognized.');
        }
      } catch {
        if (active) {
          setResult('Couldn’t recognize handwriting. Please try again.');
        }
      }
    }
    void recognize();
    return () => {
      active = false;
    };
  }, [strokes]);

  return (
    <Modal animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <ThemedView style={styles.sheet}>
        <View style={styles.header}>
          <ThemedText role="heading">{handwriting?.isSupported ? 'Recognized text' : 'Live Text'}</ThemedText>
          <Button title="Done" onPress={onClose} />
        </View>
        {result ? (
          <ScrollView>
            <ThemedText selectable>{result}</ThemedText>
          </ScrollView>
        ) : preview ? (
          <>
            <ThemedText>Touch and hold a detected word, adjust the selection, then tap Copy.</ThemedText>
            <Image
              source={preview}
              style={styles.preview}
              contentFit="contain"
              cachePolicy="none"
              allowDownscaling={false}
              enableLiveTextInteraction
              onError={() => setResult('Couldn’t open the note preview. Please try again.')}
            />
          </>
        ) : (
          <ActivityIndicator accessibilityLabel="Recognizing handwriting" />
        )}
      </ThemedView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  selection: { position: 'absolute' },
  preview: { flex: 1, backgroundColor: 'white', borderRadius: Spacing.two },
  sheet: { flex: 1, padding: Spacing.four, gap: Spacing.three },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
});
