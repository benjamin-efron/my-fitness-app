import { useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { colors, typography } from '@/constants/theme';
import { displayName } from '@/data/displayNames';
import type { Exercise } from '@/data/exercises';
import type { ProgramExerciseTarget } from '@/data/programStorage';
import { useReduceMotion } from '@/hooks/useReduceMotion';
import { computeMuscleGroupTiers, TierBar, tierName, TiersExplained } from '@/muscleGroupTiers';

type Props = {
  exercise: Exercise;
  weeklySets: number;
  /** The program as saved, with or without this exercise in it. */
  programTargets: ProgramExerciseTarget[];
  exercises: Exercise[];
};

/**
 * What a weekly target would do for each muscle group the exercise works:
 * its bar, with the exercise's share hollow, and the tier it goes from and
 * to. The solid part of the bar is every other exercise, so an exercise being
 * changed isn't counted twice.
 */
export function TargetEffect({ exercise, weeklySets, programTargets, exercises }: Props) {
  const reduceMotion = useReduceMotion();
  const rows = useMemo(() => {
    const others = programTargets.filter((target) => target.exerciseId !== exercise.id);
    const now = computeMuscleGroupTiers(programTargets, exercises);
    const without = computeMuscleGroupTiers(others, exercises);
    return computeMuscleGroupTiers([...others, { exerciseId: exercise.id, weeklySets }], exercises)
      .map((tier, index) => ({ tier, without: without[index], from: now[index].currentTier }))
      .filter(({ tier: { muscleGroup } }) =>
        [...exercise.primaryMuscles, ...exercise.secondaryMuscles].includes(muscleGroup)
      );
  }, [exercise, weeklySets, programTargets, exercises]);

  if (rows.length === 0) {
    return null;
  }

  return (
    <>
      <View style={styles.header}>
        <Text style={styles.title}>What it does for you</Text>
        <TiersExplained />
      </View>
      {rows.map(({ tier, without, from }) => {
        const to = tier.currentTier;
        return (
          <View key={tier.muscleGroup} style={styles.row} testID={`effect-row-${tier.muscleGroup}`}>
            <View style={styles.header}>
              <Text style={styles.name}>
                {exercise.primaryMuscles.includes(tier.muscleGroup)
                  ? displayName(tier.muscleGroup)
                  : `${displayName(tier.muscleGroup)} · indirect`}
              </Text>
              <Text style={[styles.tier, from !== to && styles.tierChanged]}>
                {from === to ? tierName(to) : `${tierName(from)} → ${tierName(to)}`}
              </Text>
            </View>
            <TierBar tier={tier} without={without} testIDPrefix="effect" animate={!reduceMotion} />
          </View>
        );
      })}
    </>
  );
}

const styles = StyleSheet.create({
  row: {
    gap: 6,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  title: {
    ...typography.label,
    color: colors.text,
    fontWeight: '600',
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
