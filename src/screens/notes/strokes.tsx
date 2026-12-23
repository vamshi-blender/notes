import { Group, Path, type SkPath } from '@shopify/react-native-skia';
import type { PropsWithChildren } from 'react';

type StrokesProps = PropsWithChildren<{
  strokes: SkPath[];
  color: string;
}>;

/** Ink in the one pen style, drawn the same on the page and in shared images. */
export function Strokes({ strokes, color, children }: StrokesProps) {
  return (
    <Group color={color} style="stroke" strokeWidth={3} strokeCap="round" strokeJoin="round">
      {strokes.map((stroke, index) => (
        <Path key={index} path={stroke} />
      ))}
      {children}
    </Group>
  );
}
