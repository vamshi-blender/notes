import { drawAsImage, Fill, Group } from '@shopify/react-native-skia';
import { File, Paths } from 'expo-file-system';
import { Alert, Dimensions, PixelRatio, Share } from 'react-native';

import { inkBounds } from '@/screens/notes/stroke-geometry';
import { Strokes, type Stroke } from '@/screens/notes/strokes';

const MAX_IMAGE_SIZE = 16000;

export async function renderNote(
  strokes: Stroke[],
  cropToInk = false,
  colors = { background: 'white', text: 'black' },
) {
  const page = Dimensions.get('window');
  let left = 0;
  let top = 0;
  let right = page.width;
  let bottom = page.height;
  if (cropToInk && strokes.length) {
    // Keep short notes large enough to select in the Live Text preview.
    ({ left, top, right, bottom } = inkBounds(strokes, 24));
  } else {
    bottom = Math.max(bottom, inkBounds(strokes, 24).bottom);
  }
  // Longer images don't fit in a GPU texture, so a very long note is drawn smaller.
  const scale = Math.min(PixelRatio.get(), MAX_IMAGE_SIZE / Math.max(right - left, bottom - top));
  const image = await drawAsImage(
    <Group transform={[{ scale }]}>
      <Fill color={colors.background} />
      <Group transform={[{ translateX: -left }, { translateY: -top }]}>
        <Strokes strokes={strokes} color={colors.text} />
      </Group>
    </Group>,
    { width: Math.ceil((right - left) * scale), height: Math.ceil((bottom - top) * scale) },
  );
  if (!image) {
    throw new Error('The note could not be drawn.');
  }
  return { image, frame: { left, top, width: right - left, height: bottom - top } };
}

export async function shareNote(strokes: Stroke[], anchor?: number) {
  try {
    const { image } = await renderNote(strokes);
    const file = new File(Paths.cache, 'Note.png');
    file.create({ overwrite: true });
    await file.write(image.encodeToBytes());
    await Share.share({ url: file.uri }, { anchor });
  } catch (error) {
    console.error(error);
    Alert.alert('Couldn’t share the note', 'Please try again.');
  }
}
