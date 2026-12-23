import { SymbolView, type SymbolViewProps } from 'expo-symbols';
import { Pressable, StyleSheet } from 'react-native';

import { GlassSurface } from '@/components/glass-surface';
import { useTheme } from '@/hooks/use-theme';

type HeaderGlassItem<Id extends string> = {
  id: Id;
  icon: SymbolViewProps['name'];
  /** Symbols are scaled to fit a square, so wide ones need a bigger size to look equal. */
  size: number;
  label: string;
  disabled?: boolean;
};

type HeaderGlassGroupProps<Id extends string> = {
  items: HeaderGlassItem<Id>[];
  onPress: (id: Id) => void;
};

/**
 * Glass capsule of icon buttons for the middle of the header. iPadOS draws glass behind
 * the header's left and right buttons, but not behind its center, so this draws its own.
 */
export function HeaderGlassGroup<Id extends string>({
  items,
  onPress,
}: HeaderGlassGroupProps<Id>) {
  const theme = useTheme();

  return (
    <GlassSurface style={styles.capsule}>
      {items.map(({ id, icon, size, label, disabled }) => (
        <Pressable
          key={id}
          role="button"
          aria-label={label}
          disabled={disabled}
          onPress={() => onPress(id)}
          style={styles.button}>
          {({ pressed }) => (
            <SymbolView
              name={icon}
              size={size}
              tintColor={theme.text}
              style={disabled ? styles.disabled : pressed && styles.pressed}
            />
          )}
        </Pressable>
      ))}
    </GlassSurface>
  );
}

const styles = StyleSheet.create({
  capsule: {
    flexDirection: 'row',
    height: 44,
    paddingHorizontal: 4,
    borderRadius: 22,
  },
  button: {
    width: 54,
    alignItems: 'center',
    justifyContent: 'center',
  },
  disabled: {
    opacity: 0.3,
  },
  pressed: {
    opacity: 0.5,
  },
});
