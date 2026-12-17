import { useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { colors, typography } from '@/constants/theme';
import { displayName } from '@/data/displayNames';
import type { Exercise } from '@/data/exercises';
import type { ProgramExerciseTarget } from '@/data/programStorage';
import { computeExerciseDelta, computeMuscleGroupTiers, TierBar, tierLabel } from '@/muscleGroupTiers';

type Props = {
  exercise: Exercise;
  weeklySets: number;
  /** The program as saved, with or without this exercise in it. */
  programTargets: ProgramExerciseTarget[];
  exercises: Exercise[];
};

/**
 * What a weekly target would do for each muscle group the exercise works:
 * its bar, and the tier it goes from and to. The solid part of the bar is
 * every other exercise, so an exercise being changed isn't counted twice.
 */
export function TargetEffect({ exercise, weeklySets, programTargets, exercises }: Props) {
  const rows = useMemo(() => {
    const others = programTargets.filter((target) => target.exerciseId !== exercise.id);
    const now = computeMuscleGroupTiers(programTargets, exercises);
    const after = computeMuscleGroupTiers([...others, { exerciseId: exercise.id, weeklySets }], exercises);
    const deltas = computeExerciseDelta(exercise, weeklySets);
    return computeMuscleGroupTiers(others, exercises).flatMap((tier, index) => {
      const delta = deltas[tier.muscleGroup];
      return delta ? [{ tier, delta, from: now[index].currentTier, to: after[index].currentTier }] : [];
    });
  }, [exercise, weeklySets, programTargets, exercises]);

  return rows.map(({ tier, delta, from, to }) => (
    <View key={tier.muscleGroup} style={styles.row} testID={`effect-row-${tier.muscleGroup}`}>
      <View style={styles.header}>
        <Text style={styles.name}>
          {exercise.primaryMuscles.includes(tier.muscleGroup)
            ? displayName(tier.muscleGroup)
            : `${displayName(tier.muscleGroup)} · indirect`}
        </Text>
        <Text style={[styles.tier, from !== to && styles.tierChanged]}>
          {from === to ? tierLabel(to) : `${tierLabel(from)} → ${tierLabel(to)}`}
        </Text>
      </View>
      <TierBar tier={tier} testIDPrefix="effect" proposedDelta={delta} />
    </View>
  ));
}

const styles = StyleSheet.create({
  row: {
    gap: 6,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 8,
  },
  name: {
    ...typography.label,
    color: colors.text,
    flexShrink: 1,
  },
  tier: {
    ...typography.label,
    color: colors.textMuted,
  },
  tierChanged: {
    color: colors.text,
    fontWeight: '600',
  },
});
