import { Pressable, StyleSheet, Text, View } from 'react-native';

import { colors, typography } from '@/constants/theme';
import type { Exercise } from '@/data/exercises';
import type { ProgramExerciseTarget } from '@/data/programStorage';

type Props = {
  exercise: Exercise;
  target: ProgramExerciseTarget;
  /** Omitted for a read-only listing (e.g. the Program overview screen) — present wherever selecting the row to edit its target is offered. */
  onPress?: () => void;
  /** Omitted for a read-only listing — present only where removal is offered (the Weekly Plan editor). */
  onRemove?: () => void;
};

/**
 * One programmed exercise's weekly target — name (resolved via
 * `loadExercises()`), weekly set count, reps, weight, and rest. Shared
 * row shape between the Weekly Plan editor and the Program overview
 * screen (`spec.md` sections 1 and 2a), which differ only in whether
 * selecting or removing a row is offered.
 */
export function ProgramExerciseRow({ exercise, target, onPress, onRemove }: Props) {
  const info = (
    <View style={styles.info}>
      <Text style={styles.name}>{exercise.name}</Text>
      <Text style={styles.detail}>
        {`${target.weeklySets} sets/wk · ${target.reps ?? '—'} reps · ${target.weight ?? '—'} lbs · ${target.restSeconds}s rest`}
      </Text>
    </View>
  );

  return (
    <View style={styles.row} testID={`program-exercise-row-${target.exerciseId}`}>
      {onPress ? (
        <Pressable
          style={styles.infoPressable}
          onPress={onPress}
          accessibilityRole="button"
          accessibilityLabel={`Edit ${exercise.name}`}
        >
          {info}
        </Pressable>
      ) : (
        info
      )}
      {onRemove && (
        <Pressable
          onPress={onRemove}
          accessibilityRole="button"
          accessibilityLabel={`Remove ${exercise.name}`}
          style={styles.removeButton}
        >
          <Text style={styles.removeText}>Remove</Text>
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: colors.cardBackground,
    borderRadius: 12,
    padding: 16,
    gap: 8,
  },
  infoPressable: {
    flex: 1,
  },
  info: {
    flex: 1,
    gap: 4,
  },
  name: {
    ...typography.cardTitle,
    color: colors.text,
  },
  detail: {
    ...typography.label,
    color: colors.textMuted,
  },
  removeButton: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: colors.filterChip.background,
  },
  removeText: {
    ...typography.label,
    color: colors.text,
    fontWeight: '600',
  },
});
