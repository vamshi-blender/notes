import { Pressable, StyleSheet, type PressableProps } from 'react-native';

type HeaderIconButtonProps = Omit<PressableProps, 'style' | 'hitSlop' | 'role'>;

/** Button for header items that a plain Stack.Toolbar.Button can't do. */
export function HeaderIconButton(props: HeaderIconButtonProps) {
  return (
    <Pressable
      role="button"
      hitSlop={4}
      style={({ pressed }) => [
        styles.button,
        props.disabled ? styles.disabled : pressed && styles.pressed,
      ]}
      {...props}
    />
  );
}

const styles = StyleSheet.create({
  button: {
    width: 36,
    height: 36,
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
