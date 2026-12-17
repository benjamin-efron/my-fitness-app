import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { colors, typography } from '@/constants/theme';
import type { Removal } from '@/data/programChanges';

type Props = {
  /** What was just removed, or `null` to show nothing. */
  removal: Removal | null;
  onUndo: () => void;
};

/** Says what was just removed and offers to put it back. Goes at the bottom of a screen, under what scrolls. */
export function UndoBar({ removal, onUndo }: Props) {
  const { bottom } = useSafeAreaInsets();

  if (!removal) {
    return null;
  }
  return (
    <View style={[styles.bar, { paddingBottom: Math.max(12, bottom) }]}>
      <Text style={styles.text}>{`Removed ${removal.name}`}</Text>
      <Pressable onPress={onUndo} accessibilityRole="button" hitSlop={12}>
        <Text style={styles.undo}>Undo</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    backgroundColor: colors.text,
    paddingHorizontal: 16,
    paddingTop: 12,
  },
  text: {
    ...typography.label,
    color: colors.cardBackground,
    flex: 1,
  },
  undo: {
    ...typography.cardTitle,
    color: colors.cardBackground,
  },
});
