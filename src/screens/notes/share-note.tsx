import { drawAsImage, Fill, Group, type SkPath } from '@shopify/react-native-skia';
import { File, Paths } from 'expo-file-system';
import { Alert, Dimensions, PixelRatio, Share } from 'react-native';

import { Strokes } from '@/screens/notes/strokes';

/** Opens the share sheet with the page as an image: black ink on white, even in dark mode. */
export async function shareNote(strokes: SkPath[], anchor?: number) {
  try {
    const { width, height } = Dimensions.get('window');
    const scale = PixelRatio.get();
    const image = await drawAsImage(
      <Group transform={[{ scale }]}>
        <Fill color="white" />
        <Strokes strokes={strokes} color="black" />
      </Group>,
      { width: width * scale, height: height * scale },
    );
    if (!image) {
      throw new Error('The note could not be drawn.');
    }

    const file = new File(Paths.cache, 'Note.png');
    file.create({ overwrite: true });
    await file.write(image.encodeToBytes());
    await Share.share({ url: file.uri }, { anchor });
  } catch (error) {
    console.error(error);
    Alert.alert('Couldn’t share the note', 'Please try again.');
  }
}
