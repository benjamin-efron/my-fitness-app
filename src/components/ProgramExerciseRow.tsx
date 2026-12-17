import { Pressable, StyleSheet, Text } from 'react-native';

import { colors, typography } from '@/constants/theme';
import type { Exercise } from '@/data/exercises';
import type { ProgramExerciseTarget } from '@/data/programStorage';

type Props = {
  exercise: Exercise;
  target: ProgramExerciseTarget;
  /** Something about it that needs attention, such as sets that aren't on a day. */
  warning?: string;
  onPress: () => void;
};

/** One exercise in the program, with its weekly target. Tapping it opens the target. */
export function ProgramExerciseRow({ exercise, target, warning, onPress }: Props) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}
      testID={`program-exercise-row-${target.exerciseId}`}
    >
      <Text style={styles.name}>{exercise.name}</Text>
      <Text style={styles.detail}>
        {`${target.weeklySets} ${target.weeklySets === 1 ? 'set' : 'sets'} a week · ${target.reps ?? '—'} reps · ${target.weight ?? '—'} lbs · ${target.restSeconds}s rest`}
      </Text>
      {warning && <Text style={styles.warning}>{warning}</Text>}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    backgroundColor: colors.cardBackground,
    borderRadius: 12,
    padding: 16,
    gap: 4,
  },
  pressed: {
    opacity: 0.6,
  },
  name: {
    ...typography.cardTitle,
    color: colors.text,
  },
  detail: {
    ...typography.label,
    color: colors.textMuted,
  },
  warning: {
    ...typography.label,
    color: colors.warning,
    fontWeight: '600',
  },
});
