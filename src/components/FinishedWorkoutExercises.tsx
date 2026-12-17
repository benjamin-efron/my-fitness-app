import { StyleSheet, Text, View } from 'react-native';

import { colors, typography } from '@/constants/theme';
import { formatSet } from '@/data/workout';
import type { LoggedExercise } from '@/data/workout';

/** What was done in a finished workout: each exercise with its logged sets, one per line, or "Skipped". */
export function FinishedWorkoutExercises({ exercises }: { exercises: LoggedExercise[] }) {
  return (
    <View style={styles.card}>
      {exercises.map((exercise) => (
        <View key={exercise.exerciseId} style={styles.exercise}>
          <Text style={styles.name}>{exercise.name}</Text>
          {exercise.sets.map((set, index) => (
            <Text key={index} style={styles.set}>
              {formatSet(set)}
            </Text>
          ))}
          {exercise.sets.length === 0 && <Text style={styles.skipped}>Skipped</Text>}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.cardBackground,
    borderRadius: 12,
    padding: 16,
    gap: 14,
  },
  exercise: {
    gap: 3,
  },
  name: {
    ...typography.label,
    color: colors.text,
    fontWeight: '600',
  },
  set: {
    ...typography.label,
    color: colors.text,
  },
  skipped: {
    ...typography.label,
    color: colors.textMuted,
  },
});
