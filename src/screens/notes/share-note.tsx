import { drawAsImage, Fill, Group, type SkPath } from '@shopify/react-native-skia';
import { File, Paths } from 'expo-file-system';
import { Alert, Dimensions, PixelRatio, Share } from 'react-native';

import { Strokes } from '@/screens/notes/strokes';

export async function renderNote(
  strokes: SkPath[],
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
    left = top = Infinity;
    right = bottom = -Infinity;
    for (const stroke of strokes) {
      const { x, y, width, height } = stroke.getBounds();
      left = Math.min(left, x - 24);
      top = Math.min(top, y - 24);
      right = Math.max(right, x + width + 24);
      bottom = Math.max(bottom, y + height + 24);
    }
  }
  const scale = PixelRatio.get();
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

export async function shareNote(strokes: SkPath[], anchor?: number) {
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
