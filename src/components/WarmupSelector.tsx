import { useState } from 'react';
import { StyleSheet, Switch, Text, View } from 'react-native';

import { colors, typography } from '@/constants/theme';
import { loadWarmupExercises } from '@/data/warmupExercises';
import type { WarmupExercise } from '@/data/warmupExercises';

type Props = {
  /** The warmup ids currently chosen. The parent owns the selection, so it survives this list closing and opening again. */
  selectedIds: string[];
  /** Called after every toggle with the whole new selection: a turned-on warmup is added at the end, a turned-off one is taken out. */
  onSelectionChange: (selectedIds: string[]) => void;
};

/**
 * The warmup menu from the program builder spec's "Warmup routine
 * selection": the fixed six-exercise menu (`data/warmupExercises.json`),
 * rendered as on/off toggles with each exercise's name and its static
 * `instructions` copy. There's no sets/reps/weight/rest entry, since a
 * warmup exercise's prescription never varies. Shown on the editor's
 * warmups page. The selection is controlled by the parent, which folds it
 * into the saved program's `warmupExerciseIds`; this component never
 * persists anything.
 */
export function WarmupSelector({ selectedIds, onSelectionChange }: Props) {
  const [warmupExercises] = useState<WarmupExercise[]>(() => loadWarmupExercises());
  const selected = new Set(selectedIds);

  function toggle(id: string) {
    onSelectionChange(selected.has(id) ? selectedIds.filter((selectedId) => selectedId !== id) : [...selectedIds, id]);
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
            value={selected.has(warmupExercise.id)}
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
