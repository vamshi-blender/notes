import { Group, Path, type SkPath } from '@shopify/react-native-skia';
import type { PropsWithChildren } from 'react';

export const PEN_SIZES = [1, 2, 3, 6, 12];
/** Without a color, ink follows the theme: black on light, white on dark. */
export type PenSetting = { width: number; opacity: number; color?: string };
export type Stroke = PenSetting & { path: SkPath };

type StrokesProps = PropsWithChildren<{
  strokes: Stroke[];
  color: string;
}>;

/** Ink drawn the same on the page and in shared images. */
export function Strokes({ strokes, color, children }: StrokesProps) {
  return (
    <Group color={color} style="stroke" strokeCap="round" strokeJoin="round">
      {strokes.map(({ path, width, opacity, color: ownColor }, index) => (
        <Path
          key={index}
          path={path}
          strokeWidth={width}
          opacity={opacity}
          color={ownColor ?? color}
        />
      ))}
      {children}
    </Group>
  );
}
