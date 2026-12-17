import { useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { DaySummary } from '@/components/DaySummary';
import { SetStepper } from '@/components/SetStepper';
import { colors, typography } from '@/constants/theme';
import { getCalibrations } from '@/data/calibrationStorage';
import type { CalibrationResult } from '@/data/calibrationStorage';
import {
  DEFAULT_DAY_COUNT,
  MAX_DAYS,
  emptyDays,
  placedSets,
  placementLine,
  reconcile,
  setsOnDay,
  summarizeDay,
  withDayAdded,
  withDayRemoved,
  withSetsOnDay,
} from '@/data/dayPlan';
import type { Exercise } from '@/data/exercises';
import type { Program, ProgramDay } from '@/data/programStorage';

type Props = {
  program: Program;
  exercises: Exercise[];
  /** Changes the program, as `useProgram` does. */
  change: (update: (current: Program) => Program, removed?: string) => Program | null;
  /** The chosen day, from 0. Past the last day means the last one. */
  selected: number;
  onSelect: (index: number) => void;
};

/** How soon after removing a day another tap counts as the same one, in milliseconds. */
const DOUBLE_TAP = 600;

/** The program's days, or a few empty ones to start with when it has never been split. */
function daysOf(program: Program): ProgramDay[] {
  return program.days.length > 0 ? program.days : emptyDays(DEFAULT_DAY_COUNT);
}

/**
 * Program's Days tab: splits the weekly sets across Day 1, Day 2 and so on,
 * by hand. Pick a day, then tap + and − to place each exercise's sets on it.
 * Each exercise says how its sets across all days compare to its weekly
 * target, and can change the target to match.
 */
export function ProgramDays({ program, exercises, change, selected, onSelect }: Props) {
  const [calibrations, setCalibrations] = useState<Map<string, CalibrationResult>>(new Map());
  const removedAt = useRef(-Infinity);
  const exercisesById = useMemo(() => new Map(exercises.map((exercise) => [exercise.id, exercise])), [exercises]);

  const exerciseIds = program.exercises.map((target) => target.exerciseId).join();

  useEffect(() => {
    let cancelled = false;

    async function load() {
      const found = await getCalibrations(exerciseIds.split(','));
      if (!cancelled) {
        setCalibrations(found);
      }
    }

    load();

    return () => {
      cancelled = true;
    };
  }, [exerciseIds]);

  const days = daysOf(program);
  const dayIndex = Math.min(selected, days.length - 1);
  const dayNumber = dayIndex + 1;
  const day = days[dayIndex];
  const rows = program.exercises.flatMap((target) => {
    const exercise = exercisesById.get(target.exerciseId);
    return exercise ? [{ target, exercise }] : [];
  });

  // Each change is worked out from the program it's given, which is newer
  // than the one drawn here when taps come quickly.
  function changeSets(exerciseId: string, by: 1 | -1) {
    change((current) => {
      const currentDays = daysOf(current);
      const sets = Math.max(0, setsOnDay(currentDays[dayIndex], exerciseId) + by);
      return { ...current, days: withSetsOnDay(currentDays, dayIndex, exerciseId, sets) };
    });
  }

  function matchWeeklyTarget(exerciseId: string) {
    change((current) => ({
      ...current,
      exercises: current.exercises.map((target) =>
        target.exerciseId === exerciseId ? { ...target, weeklySets: placedSets(current.days, exerciseId) } : target
      ),
    }));
  }

  function addDay() {
    const changed = change((current) => ({ ...current, days: withDayAdded(daysOf(current)) }));
    if (changed) {
      onSelect(changed.days.length - 1);
    }
  }

  function removeDay() {
    // Removing a day puts the one before it under the same button, so a
    // double tap would take both, and only the second could be undone.
    const now = Date.now();
    if (now - removedAt.current < DOUBLE_TAP) {
      return;
    }
    removedAt.current = now;
    change((current) => ({ ...current, days: withDayRemoved(daysOf(current), dayIndex) }), `Day ${dayNumber}`);
    onSelect(Math.max(0, dayIndex - 1));
  }

  if (rows.length === 0) {
    return (
      <View style={styles.content}>
        <Text style={styles.muted}>Add exercises to your program first, then split their weekly sets into days.</Text>
      </View>
    );
  }

  return (
    // The day buttons stay in view while the exercises scroll under them, so
    // it's always clear which day the sets are going on.
    <ScrollView contentContainerStyle={styles.content} stickyHeaderIndices={[0]}>
      <View style={styles.dayChips}>
        {days.map((_, index) => {
          const isSelected = index === dayIndex;
          return (
            <Pressable
              key={index}
              onPress={() => onSelect(index)}
              hitSlop={6}
              accessibilityRole="button"
              accessibilityState={{ selected: isSelected }}
              style={[styles.chip, isSelected && styles.chipSelected]}
            >
              <Text style={[styles.chipText, isSelected && styles.chipTextSelected]}>{`Day ${index + 1}`}</Text>
            </Pressable>
          );
        })}
        {days.length < MAX_DAYS && (
          <Pressable onPress={addDay} accessibilityRole="button" style={styles.chip} hitSlop={6}>
            <Text style={styles.chipText}>Add day</Text>
          </Pressable>
        )}
      </View>

      <View style={styles.card}>
        <View style={styles.cardHeader}>
          <Text style={styles.cardTitle}>{`Day ${dayNumber}`}</Text>
          {days.length > 1 && (
            <Pressable
              onPress={removeDay}
              accessibilityRole="button"
              accessibilityLabel={`Remove Day ${dayNumber}`}
              style={styles.smallButton}
              hitSlop={8}
            >
              <Text style={styles.smallButtonText}>Remove day</Text>
            </Pressable>
          )}
        </View>
        <DaySummary summary={summarizeDay(day, program.exercises, exercisesById, calibrations)} />
      </View>

      <Text style={styles.sectionTitle}>{`Sets on Day ${dayNumber}`}</Text>
      {rows.map(({ target, exercise }) => {
        const placement = reconcile(days, target);
        const addsUp = placement.difference === 0;
        return (
          <View key={target.exerciseId} style={styles.card} testID={`day-row-${target.exerciseId}`}>
            <View style={styles.rowTop}>
              <Text style={styles.exerciseName}>{exercise.name}</Text>
              <SetStepper
                sets={setsOnDay(day, target.exerciseId)}
                onChange={(by) => changeSets(target.exerciseId, by)}
                of={`set of ${exercise.name} on Day ${dayNumber}`}
                testID={`day-sets-${target.exerciseId}`}
              />
            </View>
            <Text style={addsUp ? styles.muted : styles.warning} testID={`day-status-${target.exerciseId}`}>
              {placementLine(placement)}
            </Text>
            {!addsUp && placement.placed > 0 && (
              <Pressable
                onPress={() => matchWeeklyTarget(target.exerciseId)}
                accessibilityRole="button"
                accessibilityLabel={`Make ${exercise.name}'s weekly target ${placement.placed}`}
                style={[styles.smallButton, styles.matchButton]}
                hitSlop={8}
              >
                <Text style={styles.smallButtonText}>{`Make weekly target ${placement.placed}`}</Text>
              </Pressable>
            )}
          </View>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: {
    padding: 16,
    paddingTop: 8,
    gap: 12,
  },
  dayChips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    backgroundColor: colors.background,
    paddingVertical: 8,
  },
  chip: {
    backgroundColor: colors.filterChip.background,
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  chipSelected: {
    backgroundColor: colors.filterChip.backgroundSelected,
  },
  chipText: {
    ...typography.label,
    color: colors.filterChip.text,
    fontWeight: '600',
  },
  chipTextSelected: {
    color: colors.filterChip.textSelected,
  },
  card: {
    backgroundColor: colors.cardBackground,
    borderRadius: 12,
    padding: 16,
    gap: 8,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  cardTitle: {
    ...typography.cardTitle,
    color: colors.text,
  },
  sectionTitle: {
    ...typography.cardTitle,
    color: colors.text,
    marginTop: 4,
  },
  rowTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  exerciseName: {
    ...typography.cardTitle,
    color: colors.text,
    flex: 1,
  },
  muted: {
    ...typography.label,
    color: colors.textMuted,
  },
  warning: {
    ...typography.label,
    color: colors.warning,
    fontWeight: '600',
  },
  smallButton: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: colors.filterChip.background,
  },
  smallButtonText: {
    ...typography.label,
    color: colors.text,
    fontWeight: '600',
  },
  matchButton: {
    alignSelf: 'flex-start',
  },
});
