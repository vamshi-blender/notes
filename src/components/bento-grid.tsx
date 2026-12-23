import { createContext, use, type PropsWithChildren } from 'react';
import { ScrollView, StyleSheet, useWindowDimensions } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';

const GAP = 12;
const WIDE_COLUMNS = 6;
const NARROW_COLUMNS = 2;
const WIDE_BREAKPOINT = 700;

const GridContext = createContext({ columnWidth: 0, isWide: false });

/** Scrolling grid: 6 columns on iPad, 2 on iPhone. Cards in a row share the same height. */
export function BentoGrid({ children }: PropsWithChildren) {
  const { width } = useWindowDimensions();
  const isWide = width >= WIDE_BREAKPOINT;
  const columns = isWide ? WIDE_COLUMNS : NARROW_COLUMNS;
  const columnWidth = Math.floor((width - Spacing.three * 2 - GAP * (columns - 1)) / columns);

  return (
    <ScrollView
      automaticallyAdjustKeyboardInsets
      contentInsetAdjustmentBehavior="automatic"
      keyboardDismissMode="interactive"
      contentContainerStyle={styles.grid}>
      <GridContext value={{ columnWidth, isWide }}>{children}</GridContext>
    </ScrollView>
  );
}

type BentoCardProps = PropsWithChildren<{
  title: string;
  /** Columns out of 6 on iPad. */
  wide: 2 | 3 | 4 | 6;
  /** Columns out of 2 on iPhone. */
  narrow?: 1 | 2;
}>;

export function BentoCard({ title, wide, narrow = 2, children }: BentoCardProps) {
  const { columnWidth, isWide } = use(GridContext);
  const span = isWide ? wide : narrow;

  return (
    <ThemedView
      type="backgroundElement"
      style={[styles.card, { width: columnWidth * span + GAP * (span - 1) }]}>
      <ThemedText type="smallBold" themeColor="textSecondary">
        {title}
      </ThemedText>
      {children}
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: GAP,
    padding: Spacing.three,
  },
  card: {
    padding: Spacing.three,
    borderRadius: Spacing.four,
    borderCurve: 'continuous',
    gap: Spacing.three,
  },
});
