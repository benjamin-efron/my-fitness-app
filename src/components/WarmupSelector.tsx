import { useState } from 'react';
import { StyleSheet, Switch, Text, View } from 'react-native';

import { colors, typography } from '@/constants/theme';
import { loadWarmupExercises } from '@/data/warmupExercises';
import type { WarmupExercise } from '@/data/warmupExercises';

type Props = {
  /** Seeds the initial selection (e.g. a saved program's `warmupExerciseIds`) once, on mount — a caller changing this after mount has no effect. To re-seed after new data arrives, remount via `key` instead (see `edit.tsx`'s `initialLoadComplete` comment for why). */
  initialSelectedIds?: string[];
  onSelectionChange?: (selectedIds: string[]) => void;
};

/**
 * The warmup routine picker from `spec.md`'s "Warmup" section: the fixed
 * six-exercise menu (`data/warmupExercises.json`), rendered as multi-select
 * toggles (name plus its static `instructions` copy — no sets/reps/weight/rest
 * entry, since a warmup exercise's prescription never varies). Owns its
 * selection in-memory, optionally seeded from `initialSelectedIds`, and
 * reports the current set of chosen ids via `onSelectionChange` after every
 * toggle for a parent to fold into the saved program (`spec.md`'s
 * `warmupExerciseIds`) — this component only tracks the selection, it
 * doesn't persist it.
 */
export function WarmupSelector({ initialSelectedIds, onSelectionChange }: Props) {
  const [warmupExercises] = useState<WarmupExercise[]>(() => loadWarmupExercises());
  const [selectedIds, setSelectedIds] = useState<ReadonlySet<string>>(() => new Set(initialSelectedIds));

  function toggle(id: string) {
    const next = new Set(selectedIds);
    if (next.has(id)) {
      next.delete(id);
    } else {
      next.add(id);
    }
    setSelectedIds(next);
    onSelectionChange?.(Array.from(next));
  }

  return (
    <View style={styles.container}>
      {warmupExercises.map((warmupExercise) => (
        <View key={warmupExercise.id} style={styles.row}>
          <View style={styles.textContainer}>
            <Text style={styles.name}>{warmupExercise.name}</Text>
            <Text style={styles.instructions}>{warmupExercise.instructions}</Text>
          </View>
          <Switch
            accessibilityLabel={warmupExercise.name}
            value={selectedIds.has(warmupExercise.id)}
            onValueChange={() => toggle(warmupExercise.id)}
          />
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: 12,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: colors.cardBackground,
    borderRadius: 10,
    padding: 12,
    gap: 12,
  },
  textContainer: {
    flex: 1,
    gap: 2,
  },
  name: {
    ...typography.cardTitle,
    color: colors.text,
  },
  instructions: {
    ...typography.label,
    color: colors.textMuted,
  },
});
