import { SymbolView } from 'expo-symbols';
import { StyleSheet, View } from 'react-native';

import { useTheme } from '@/hooks/use-theme';
import { HeaderIconButton } from '@/screens/notes/header-icon-button';

type MarkupButtonProps = {
  active: boolean;
  onPress: () => void;
};

/** Pencil button for the header. No system icon has the ring Notes shows while active. */
export function MarkupButton({ active, onPress }: MarkupButtonProps) {
  const theme = useTheme();

  return (
    <HeaderIconButton aria-label="Drawing tools" aria-selected={active} onPress={onPress}>
      {active ? (
        <View style={[styles.ring, { borderColor: theme.text }]}>
          <SymbolView name="pencil.tip.crop.circle.fill" size={20} tintColor={theme.text} />
        </View>
      ) : (
        <SymbolView name="pencil.tip.crop.circle" size={24} tintColor={theme.text} />
      )}
    </HeaderIconButton>
  );
}

const styles = StyleSheet.create({
  ring: {
    width: 25,
    height: 25,
    borderRadius: 12.5,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
