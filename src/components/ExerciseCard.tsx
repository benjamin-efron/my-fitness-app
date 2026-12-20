import { Pressable, StyleSheet, Text, View } from 'react-native';

import { colors, typography } from '@/constants/theme';
import { calibrationLine } from '@/data/calibration';
import type { CalibrationResult } from '@/data/calibrationStorage';
import { displayNames } from '@/data/displayNames';
import type { Exercise } from '@/data/exercises';

type Props = {
  exercise: Exercise;
  /** The exercise's calibration, if it has one, shown as its last result. */
  calibration?: CalibrationResult;
  /** Shows an "In program" badge; set by the program's picker for exercises already in it. */
  inProgram?: boolean;
  onPress: () => void;
};

/**
 * One exercise to choose, in Calibration and the program's exercise picker.
 * Primary muscles get the more vibrant treatment, secondary muscles the
 * muted one.
 *
 * INVARIANT — this same convention also applies to the calibration
 * form's header. Nothing shares the
 * styling between the two, so keep any color changes here in sync
 * with that screen by hand.
 */
export function ExerciseCard({ exercise, calibration, inProgram = false, onPress }: Props) {
  const result = calibration && calibrationLine(calibration);
  return (
    <Pressable
      onPress={onPress}
      style={styles.card}
      testID={`exercise-card-${exercise.id}`}
    >
      <View style={styles.header}>
        <Text style={styles.name}>{exercise.name}</Text>
        <View style={styles.badges}>
          {inProgram && (
            <View style={[styles.badge, styles.inProgramBadge]}>
              <Text style={[styles.badgeText, styles.inProgramBadgeText]}>In program</Text>
            </View>
          )}
        </View>
      </View>

      {exercise.primaryMuscles.length > 0 && (
        <Text style={styles.primaryMuscles}>{displayNames(exercise.primaryMuscles)}</Text>
      )}
      {exercise.secondaryMuscles.length > 0 && (
        <Text style={styles.secondaryMuscles}>{displayNames(exercise.secondaryMuscles)}</Text>
      )}

      <Text style={styles.equipment}>{displayNames(exercise.equipment)}</Text>
      {result && (
        <View style={[styles.badge, styles.result]}>
          <Text style={styles.badgeText} accessibilityLabel={`Last result: ${result.words}`}>
            {result.text}
          </Text>
        </View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.cardBackground,
    borderRadius: 12,
    padding: 16,
    gap: 4,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  name: {
    ...typography.cardTitle,
    color: colors.text,
    flexShrink: 1,
  },
  badges: {
    flexDirection: 'row',
    gap: 6,
  },
  badge: {
    backgroundColor: colors.calibratedBadge.background,
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  badgeText: {
    ...typography.badge,
    color: colors.calibratedBadge.text,
  },
  result: {
    alignSelf: 'flex-start',
    marginTop: 4,
  },
  inProgramBadge: {
    backgroundColor: colors.filterChip.background,
  },
  inProgramBadgeText: {
    color: colors.filterChip.text,
  },
  primaryMuscles: {
    ...typography.label,
    color: colors.primaryMuscle.text,
    fontWeight: '600',
  },
  secondaryMuscles: {
    ...typography.label,
    color: colors.secondaryMuscle.text,
  },
  equipment: {
    ...typography.label,
    color: colors.equipment,
    marginTop: 4,
  },
});
