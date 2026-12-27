import { useMemo, useState } from 'react';
import { router } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, Text } from 'react-native';

import { ProgramExerciseRow } from '@/components/ProgramExerciseRow';
import { colors, typography } from '@/constants/theme';
import { hasPlacedSets, placementLine, reconcile, withoutUnknownExercises } from '@/data/dayPlan';
import type { Exercise } from '@/data/exercises';
import type { Program } from '@/data/programStorage';
import { loadWarmupExercises } from '@/data/warmupExercises';

type Props = {
  program: Program;
  exercises: Exercise[];
};

/**
 * Program's Exercises tab: every exercise with its weekly target, then the
 * warmup. Once the week is split into days, exercises whose days don't add up
 * to their target say so.
 */
export function ProgramExercises({ program, exercises }: Props) {
  const [warmupExercises] = useState(() => loadWarmupExercises());

  const rows = useMemo(() => {
    const exercisesById = new Map(exercises.map((exercise) => [exercise.id, exercise]));
    const known = program.exercises.filter((target) => exercisesById.has(target.exerciseId));
    // Days holding only exercises the app doesn't have are as good as empty.
    const isSplit = hasPlacedSets(withoutUnknownExercises(program.days, known));
    return known.flatMap((target) => {
      const exercise = exercisesById.get(target.exerciseId);
      const placement = reconcile(program.days, target);
      const warning = isSplit && placement.difference !== 0 ? placementLine(placement) : undefined;
      return exercise ? [{ target, exercise, warning }] : [];
    });
  }, [program, exercises]);

  const warmupNames = warmupExercises
    .filter((warmup) => program.warmupExerciseIds.includes(warmup.id))
    .map((warmup) => warmup.name)
    .join(', ');

  return (
    <ScrollView contentContainerStyle={styles.content}>
      {rows.length === 0 && <Text style={styles.detail}>No exercises yet.</Text>}
      {rows.map(({ target, exercise, warning }) => (
        <ProgramExerciseRow
          key={target.exerciseId}
          exercise={exercise}
          target={target}
          warning={warning}
          onPress={() => router.navigate({ pathname: '/program/exercise/[id]', params: { id: target.exerciseId } })}
        />
      ))}
      <Pressable onPress={() => router.navigate('/program/pick')} accessibilityRole="button" style={styles.addButton}>
        <Text style={styles.addText}>Add exercise</Text>
      </Pressable>
      <Pressable
        onPress={() => router.navigate('/program/warmups')}
        accessibilityRole="button"
        style={({ pressed }) => [styles.warmup, pressed && styles.pressed]}
      >
        <Text style={styles.warmupTitle}>Warmup</Text>
        <Text style={styles.detail}>{warmupNames || 'None chosen'}</Text>
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: {
    padding: 16,
    gap: 12,
  },
  detail: {
    ...typography.label,
    color: colors.textMuted,
  },
  addButton: {
    alignItems: 'center',
    backgroundColor: colors.text,
    borderRadius: 10,
    paddingVertical: 14,
  },
  addText: {
    ...typography.label,
    color: colors.cardBackground,
    fontWeight: '600',
  },
  warmup: {
    backgroundColor: colors.cardBackground,
    borderRadius: 12,
    padding: 16,
    gap: 4,
    marginTop: 12,
  },
  pressed: {
    opacity: 0.6,
  },
  warmupTitle: {
    ...typography.cardTitle,
    color: colors.text,
  },
});
