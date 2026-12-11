import { useCallback, useMemo, useState } from 'react';
import { router, useFocusEffect } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { DaySummary } from '@/components/DaySummary';
import { ProgramExerciseRow } from '@/components/ProgramExerciseRow';
import { colors, typography } from '@/constants/theme';
import { getCalibrations } from '@/data/calibrationStorage';
import type { CalibrationResult } from '@/data/calibrationStorage';
import { hasPlacedSets, mismatchedTargets, reconcile, summarizeDay } from '@/data/dayPlan';
import { loadExercises } from '@/data/exercises';
import type { Exercise } from '@/data/exercises';
import { getProgram } from '@/data/programStorage';
import type { Program, ProgramExerciseTarget } from '@/data/programStorage';
import { loadWarmupExercises } from '@/data/warmupExercises';
import type { WarmupExercise } from '@/data/warmupExercises';
import { computeMuscleGroupTiers, MuscleGroupTierDetail, TappableTierSummary } from '@/muscleGroupTiers';

type ResolvedTarget = {
  target: ProgramExerciseTarget;
  exercise: Exercise;
};

/**
 * Pairs each pool entry with its exercise-database record, dropping any
 * entry whose `exerciseId` doesn't resolve — same exclusion
 * `computeMuscleGroupTiers` already applies, and the same helper shape
 * `edit.tsx` uses for its own pool listing.
 */
function resolveTargets(pool: ProgramExerciseTarget[], exercisesById: Map<string, Exercise>): ResolvedTarget[] {
  const resolved: ResolvedTarget[] = [];

  for (const target of pool) {
    const exercise = exercisesById.get(target.exerciseId);
    if (exercise) {
      resolved.push({ target, exercise });
    }
  }

  return resolved;
}

/**
 * `/program` — the Program overview from `spec.md` section 1, scoped per
 * this feature's `plan.md` Scope note: a listing of the whole weekly-target
 * pool rather than a per-day breakdown, since there's no Day Plan data to
 * break down yet. Read-only — the muscle-group tier visualization and the
 * `ProgramExerciseRow` row layout the editor itself uses, plus the
 * saved warmup selection's names/instructions, with a single "Edit
 * program" action into `/program/edit`. That route derives its own
 * starting pool/warmup selection from `getProgram()` on its own mount
 * (see its doc comment), so this screen has nothing to pass through
 * navigation params — the same is true of the empty state's "Build your
 * program" action, which lands on the same route with nothing saved to
 * load.
 *
 * Tapping the summary opens the muscle group drill-in for the stored
 * program (`TappableTierSummary`).
 *
 * Below the summary, a "Set counts" section (`MuscleGroupTierDetail`)
 * lets the user pick muscle groups and see their exact numbers, which
 * the unlabeled summary bars don't show. It lives here rather than in
 * the editor because the editor's lower half is already busy with the
 * picker and forms, and the overview is where the program gets read.
 */
export default function ProgramOverview() {
  const [exercises] = useState<Exercise[]>(() => loadExercises());
  const [warmupExercises] = useState<WarmupExercise[]>(() => loadWarmupExercises());
  const [program, setProgram] = useState<Program | null>(null);
  const [calibrations, setCalibrations] = useState<Map<string, CalibrationResult>>(new Map());

  // `useFocusEffect` rather than a mount-only effect: the Stack keeps this
  // screen mounted while `/program/edit` sits on top of it, so the program
  // has to be read again each time the overview comes back into view, or
  // it keeps showing what was stored before the last Save.
  useFocusEffect(
    useCallback(() => {
      let cancelled = false;

      async function loadProgram() {
        const result = await getProgram();
        if (cancelled) {
          return;
        }
        setProgram(result);
        if (result) {
          const found = await getCalibrations(result.exercises.map((target) => target.exerciseId));
          if (!cancelled) {
            setCalibrations(found);
          }
        }
      }

      loadProgram();

      return () => {
        cancelled = true;
      };
    }, [])
  );

  const exercisesById = useMemo(() => new Map(exercises.map((exercise) => [exercise.id, exercise])), [exercises]);
  const tiers = useMemo(() => computeMuscleGroupTiers(program?.exercises ?? [], exercises), [program, exercises]);
  const rows = useMemo(
    () => (program ? resolveTargets(program.exercises, exercisesById) : []),
    [program, exercisesById]
  );
  // Day entries for exercises missing from the exercise database are left
  // out, like the weekly rows, so a day holding only those reads as empty.
  const knownDays = useMemo(
    () =>
      program
        ? program.days.map((day) => ({
            exercises: day.exercises.filter((entry) => exercisesById.has(entry.exerciseId)),
          }))
        : [],
    [program, exercisesById]
  );
  const isSplit = hasPlacedSets(knownDays);
  const dayCards = useMemo(() => {
    if (!program || !isSplit) {
      return [];
    }
    return knownDays.map((day) => ({
      summary: summarizeDay(day, program.exercises, exercisesById, calibrations),
      entries: day.exercises.flatMap((entry) => {
        const exercise = exercisesById.get(entry.exerciseId);
        return exercise ? [{ exercise, sets: entry.sets }] : [];
      }),
    }));
  }, [program, isSplit, knownDays, exercisesById, calibrations]);
  const mismatches = useMemo(() => {
    if (!program || !isSplit) {
      return [];
    }
    return mismatchedTargets(knownDays, program.exercises).flatMap((target) => {
      const exercise = exercisesById.get(target.exerciseId);
      return exercise ? [{ exercise, ...reconcile(knownDays, target) }] : [];
    });
  }, [program, isSplit, knownDays, exercisesById]);
  const selectedWarmups = useMemo(() => {
    if (!program) {
      return [];
    }
    const selectedIds = new Set(program.warmupExerciseIds);
    return warmupExercises.filter((warmupExercise) => selectedIds.has(warmupExercise.id));
  }, [program, warmupExercises]);

  if (!program) {
    return (
      <View style={styles.container}>
        <Text style={styles.emptyText}>No program yet — build one to get started.</Text>
        <Pressable
          onPress={() => router.push('/program/edit')}
          accessibilityRole="button"
          accessibilityLabel="Build your program"
          style={styles.primaryButton}
        >
          <Text style={styles.primaryButtonText}>Build your program</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <ScrollView style={styles.scroll} contentContainerStyle={styles.content}>
      <TappableTierSummary tiers={tiers} pool={program.exercises} exercises={exercises} />
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Set counts</Text>
        <Text style={styles.sectionHint}>Pick muscle groups to see their exact weekly sets.</Text>
        <MuscleGroupTierDetail tiers={tiers} />
      </View>
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Days</Text>
        {isSplit ? (
          dayCards.map(({ summary, entries }, index) => (
            <View key={index} style={styles.dayCard} testID={`overview-day-${index + 1}`}>
              <Text style={styles.dayTitle}>{`Day ${index + 1}`}</Text>
              <DaySummary summary={summary} compact />
              {entries.length === 0 ? (
                <Text style={styles.sectionHint}>Nothing on this day yet.</Text>
              ) : (
                entries.map(({ exercise, sets }) => (
                  <Text key={exercise.id} style={styles.dayEntry}>{`${exercise.name} · ${sets} ${sets === 1 ? 'set' : 'sets'}`}</Text>
                ))
              )}
            </View>
          ))
        ) : (
          <Text style={styles.sectionHint}>Not split into days yet.</Text>
        )}
        {mismatches.length > 0 && (
          <View style={styles.mismatchBox} testID="overview-mismatches">
            <Text style={styles.mismatchTitle}>{"These don't add up to their weekly target:"}</Text>
            {mismatches.map(({ exercise, placed, weekly }) => (
              <Text key={exercise.id} style={styles.mismatchLine}>
                {`${exercise.name}: ${placed} of ${weekly} sets placed`}
              </Text>
            ))}
          </View>
        )}
        <Pressable
          onPress={() => router.push('/program/days')}
          accessibilityRole="button"
          accessibilityLabel="Plan days"
          style={styles.secondaryButton}
        >
          <Text style={styles.secondaryButtonText}>Plan days</Text>
        </Pressable>
      </View>
      <View style={styles.list}>
        <Text style={styles.sectionTitle}>Weekly targets</Text>
        {rows.map(({ target, exercise }) => (
          <ProgramExerciseRow key={target.exerciseId} exercise={exercise} target={target} />
        ))}
      </View>
      <View style={styles.warmupSection}>
        <Text style={styles.sectionTitle}>Warmup</Text>
        {selectedWarmups.map((warmupExercise) => (
          <View key={warmupExercise.id} style={styles.warmupRow}>
            <Text style={styles.warmupName}>{warmupExercise.name}</Text>
            <Text style={styles.warmupInstructions}>{warmupExercise.instructions}</Text>
          </View>
        ))}
      </View>
      <Pressable
        onPress={() => router.push('/program/edit')}
        accessibilityRole="button"
        accessibilityLabel="Edit program"
        style={styles.primaryButton}
      >
        <Text style={styles.primaryButtonText}>Edit program</Text>
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
    padding: 16,
    gap: 16,
  },
  scroll: {
    flex: 1,
    backgroundColor: colors.background,
  },
  content: {
    padding: 16,
    gap: 16,
  },
  section: {
    gap: 8,
  },
  sectionHint: {
    ...typography.label,
    color: colors.textMuted,
  },
  emptyText: {
    ...typography.label,
    color: colors.textMuted,
  },
  list: {
    gap: 12,
  },
  warmupSection: {
    gap: 8,
  },
  sectionTitle: {
    ...typography.cardTitle,
    color: colors.text,
  },
  warmupRow: {
    backgroundColor: colors.cardBackground,
    borderRadius: 10,
    padding: 12,
    gap: 2,
  },
  warmupName: {
    ...typography.cardTitle,
    color: colors.text,
  },
  warmupInstructions: {
    ...typography.label,
    color: colors.textMuted,
  },
  dayCard: {
    backgroundColor: colors.cardBackground,
    borderRadius: 12,
    padding: 16,
    gap: 6,
  },
  dayTitle: {
    ...typography.label,
    color: colors.textMuted,
    fontWeight: '600',
  },
  dayEntry: {
    ...typography.label,
    color: colors.text,
  },
  mismatchBox: {
    gap: 2,
  },
  mismatchTitle: {
    ...typography.label,
    color: colors.warning,
    fontWeight: '600',
  },
  mismatchLine: {
    ...typography.label,
    color: colors.warning,
  },
  secondaryButton: {
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.filterChip.background,
    borderRadius: 10,
    paddingVertical: 12,
  },
  secondaryButtonText: {
    ...typography.label,
    color: colors.text,
    fontWeight: '600',
  },
  primaryButton: {
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.text,
    borderRadius: 10,
    paddingVertical: 14,
  },
  primaryButtonText: {
    ...typography.label,
    color: colors.cardBackground,
    fontWeight: '600',
  },
});
