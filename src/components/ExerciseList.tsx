import { FlatList, StyleSheet, Text } from 'react-native';

import { ExerciseCard } from '@/components/ExerciseCard';
import { colors, typography } from '@/constants/theme';
import type { CalibrationResult } from '@/data/calibrationStorage';
import type { Exercise } from '@/data/exercises';

type Props = {
  exercises: Exercise[];
  /** Calibrations by exercise id. */
  calibrations: ReadonlyMap<string, CalibrationResult>;
  /** Exercises to mark "In program" (the program's picker only). */
  inProgramIds?: ReadonlySet<string>;
  onExercisePress: (exercise: Exercise) => void;
  /** Shown when there are no exercises. */
  empty?: string;
  /**
   * FlatList virtualization override, left unset in production so
   * FlatList's own tuning applies against the real ~856-entry
   * database. Exists as a seam for tests: RNTL's test renderer
   * doesn't simulate real scrolling/layout measurement, so a test
   * covering "every exercise reachable by scroll" against a list
   * longer than the default `initialNumToRender` (10) needs to force
   * a full initial render by passing a sized value here rather than
   * asserting only on whatever renders by default under
   * virtualization.
   */
  initialNumToRender?: number;
};

/**
 * The program's exercise picker's cards. `ExercisePicker` owns what to
 * show, and this takes the list it worked out and draws a card for each. Virtualized via `FlatList` — at the real ~856-entry
 * exercise database, an unvirtualized render is a genuine on-device
 * performance/memory concern.
 */
export function ExerciseList({
  exercises,
  calibrations,
  inProgramIds,
  onExercisePress,
  empty,
  initialNumToRender,
}: Props) {
  return (
    <FlatList
      style={styles.container}
      contentContainerStyle={styles.content}
      data={exercises}
      keyExtractor={(exercise) => exercise.id}
      renderItem={({ item }) => (
        <ExerciseCard
          exercise={item}
          calibration={calibrations.get(item.id)}
          inProgram={inProgramIds?.has(item.id) ?? false}
          onPress={() => onExercisePress(item)}
        />
      )}
      ListEmptyComponent={empty ? <Text style={styles.empty}>{empty}</Text> : undefined}
      initialNumToRender={initialNumToRender}
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode="on-drag"
    />
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  content: {
    padding: 16,
    gap: 12,
  },
  empty: {
    ...typography.label,
    color: colors.textMuted,
  },
});
