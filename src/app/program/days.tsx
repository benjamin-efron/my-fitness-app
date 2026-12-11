import { useEffect, useMemo, useRef, useState } from 'react';
import { router } from 'expo-router';
import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { DaySummary } from '@/components/DaySummary';
import { colors, typography } from '@/constants/theme';
import { getCalibrations } from '@/data/calibrationStorage';
import type { CalibrationResult } from '@/data/calibrationStorage';
import {
  DEFAULT_DAY_COUNT,
  MAX_DAYS,
  emptyDays,
  hasPlacedSets,
  reconcile,
  setsOnDay,
  summarizeDay,
  withDayAdded,
  withDayRemoved,
  withSetsOnDay,
} from '@/data/dayPlan';
import { loadExercises } from '@/data/exercises';
import type { Exercise } from '@/data/exercises';
import { getProgram, saveProgram } from '@/data/programStorage';
import type { Program, ProgramDay, ProgramExerciseTarget } from '@/data/programStorage';

/**
 * `/program/days` — the Day Plan. Splits the program's weekly sets across
 * Day 1, Day 2 and so on, by hand. Pick a day, then tap + and − on each
 * exercise to place its sets on that day. Every row says how its sets
 * across all days compare to its weekly target, and offers to change the
 * target to match when they differ. The selected day's summary shows its
 * total sets, estimated time, sets per muscle group and mental effort.
 *
 * Like the Weekly Plan editor, nothing is stored until Save. Weekly
 * targets changed with "Make weekly …" are saved with the days.
 * Everything is tapped, so this screen never opens the keyboard.
 */
export default function DayPlanEditor() {
  const [exercises] = useState<Exercise[]>(() => loadExercises());
  const [program, setProgram] = useState<Program | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [targets, setTargets] = useState<ProgramExerciseTarget[]>([]);
  // The days and which one is selected change together (adding a day
  // selects it, removing one moves the selection), so they live in one
  // state and every change is worked out from the latest value.
  const [plan, setPlan] = useState<{ days: ProgramDay[]; selected: number }>(() => ({
    days: emptyDays(DEFAULT_DAY_COUNT),
    selected: 0,
  }));
  const saving = useRef(false);
  const [calibrations, setCalibrations] = useState<Map<string, CalibrationResult>>(new Map());

  useEffect(() => {
    let cancelled = false;

    async function load() {
      try {
        const stored = await getProgram();
        if (cancelled) {
          return;
        }
        setProgram(stored);
        if (stored) {
          setTargets(stored.exercises);
          // A program that has never been split, or whose days have all been
          // emptied, starts with a few empty days, since nearly every program
          // needs more than one.
          setPlan({ days: hasPlacedSets(stored.days) ? stored.days : emptyDays(DEFAULT_DAY_COUNT), selected: 0 });
          const found = await getCalibrations(stored.exercises.map((target) => target.exerciseId));
          if (!cancelled) {
            setCalibrations(found);
          }
        }
      } finally {
        if (!cancelled) {
          setLoaded(true);
        }
      }
    }

    load();

    return () => {
      cancelled = true;
    };
  }, []);

  const exercisesById = useMemo(() => new Map(exercises.map((exercise) => [exercise.id, exercise])), [exercises]);
  const rows = useMemo(
    () =>
      targets.flatMap((target) => {
        const exercise = exercisesById.get(target.exerciseId);
        return exercise ? [{ target, exercise }] : [];
      }),
    [targets, exercisesById]
  );
  const { days } = plan;
  const dayIndex = Math.min(plan.selected, days.length - 1);
  const day = days[dayIndex];
  const dayNumber = dayIndex + 1;
  const summary = useMemo(
    () => summarizeDay(day, targets, exercisesById, calibrations),
    [day, targets, exercisesById, calibrations]
  );

  function selectDay(index: number) {
    setPlan((previous) => ({ ...previous, selected: index }));
  }

  function changeSets(exerciseId: string, change: 1 | -1) {
    setPlan((previous) => {
      const index = Math.min(previous.selected, previous.days.length - 1);
      const sets = setsOnDay(previous.days[index], exerciseId) + change;
      return { ...previous, days: withSetsOnDay(previous.days, index, exerciseId, Math.max(0, sets)) };
    });
  }

  function matchWeeklyTarget(exerciseId: string, weeklySets: number) {
    setTargets((previous) =>
      previous.map((target) => (target.exerciseId === exerciseId ? { ...target, weeklySets } : target))
    );
  }

  function addDay() {
    setPlan((previous) => {
      const added = withDayAdded(previous.days);
      return { days: added, selected: added.length > previous.days.length ? added.length - 1 : previous.selected };
    });
  }

  function removeDay(index: number) {
    setPlan((previous) => {
      if (previous.days.length <= 1) {
        return previous;
      }
      return { days: withDayRemoved(previous.days, index), selected: Math.max(0, index - 1) };
    });
  }

  function confirmRemoveDay() {
    const index = dayIndex;
    // An empty day goes straight away. One with sets on it asks first, since
    // its sets go with it and there's no undo.
    if (day.exercises.length === 0) {
      removeDay(index);
      return;
    }
    Alert.alert(`Remove Day ${index + 1}?`, 'Its sets will be taken off the plan.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Remove', style: 'destructive', onPress: () => removeDay(index) },
    ]);
  }

  async function handleSave() {
    // A second tap while saving would save twice and go back twice.
    if (!program || saving.current) {
      return;
    }
    saving.current = true;
    await saveProgram({
      ...program,
      exercises: targets,
      // Days with nothing on them are only kept while some day has sets, so
      // saving an untouched Day Plan doesn't count as having split the week.
      days: hasPlacedSets(days) ? days : [],
      // Overwritten by saveProgram itself.
      updatedAt: '',
    });
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/program');
    }
  }

  if (!loaded) {
    return <View style={styles.screen} />;
  }

  if (!program || rows.length === 0) {
    return (
      <View style={[styles.screen, styles.content]}>
        <Text style={styles.muted}>Add exercises to your program first, then split their weekly sets into days.</Text>
      </View>
    );
  }

  return (
    // The day buttons stay pinned while the exercises scroll under them, so
    // the selected day is always in view while placing sets.
    <ScrollView style={styles.screen} contentContainerStyle={styles.content} stickyHeaderIndices={[0]}>
      <View style={styles.dayChips}>
        {days.map((_, index) => {
          const isSelected = index === dayNumber - 1;
          return (
            <Pressable
              key={index}
              onPress={() => selectDay(index)}
              hitSlop={6}
              accessibilityRole="button"
              accessibilityLabel={`Day ${index + 1}`}
              accessibilityState={{ selected: isSelected }}
              style={[styles.chip, isSelected && styles.chipSelected]}
            >
              <Text style={[styles.chipText, isSelected && styles.chipTextSelected]}>{`Day ${index + 1}`}</Text>
            </Pressable>
          );
        })}
        {days.length < MAX_DAYS && (
          <Pressable
            onPress={addDay}
            accessibilityRole="button"
            accessibilityLabel="Add day"
            style={styles.chip}
            hitSlop={6}
          >
            <Text style={styles.chipText}>Add day</Text>
          </Pressable>
        )}
      </View>

      <View style={styles.card}>
        <View style={styles.cardHeader}>
          <Text style={styles.cardTitle}>{`Day ${dayNumber}`}</Text>
          {days.length > 1 && (
            <Pressable
              onPress={confirmRemoveDay}
              accessibilityRole="button"
              accessibilityLabel={`Remove Day ${dayNumber}`}
              style={styles.smallButton}
              hitSlop={8}
            >
              <Text style={styles.smallButtonText}>Remove day</Text>
            </Pressable>
          )}
        </View>
        <DaySummary summary={summary} />
      </View>

      <Text style={styles.sectionTitle}>{`Sets on Day ${dayNumber}`}</Text>
      {rows.map(({ target, exercise }) => {
        const sets = setsOnDay(day, target.exerciseId);
        const { placed, weekly, difference } = reconcile(days, target);
        return (
          <View key={target.exerciseId} style={styles.card} testID={`day-row-${target.exerciseId}`}>
            <View style={styles.rowTop}>
              <Text style={styles.exerciseName}>{exercise.name}</Text>
              <View style={styles.stepper}>
                <Pressable
                  onPress={() => changeSets(target.exerciseId, -1)}
                  disabled={sets === 0}
                  accessibilityRole="button"
                  accessibilityLabel={`One less set of ${exercise.name} on Day ${dayNumber}`}
                  accessibilityState={{ disabled: sets === 0 }}
                  style={[styles.stepButton, sets === 0 && styles.stepButtonDisabled]}
                  hitSlop={6}
                >
                  <Text style={styles.stepButtonText}>−</Text>
                </Pressable>
                <Text style={styles.stepValue} testID={`day-sets-${target.exerciseId}`}>
                  {sets}
                </Text>
                <Pressable
                  onPress={() => changeSets(target.exerciseId, 1)}
                  accessibilityRole="button"
                  accessibilityLabel={`One more set of ${exercise.name} on Day ${dayNumber}`}
                  style={styles.stepButton}
                  hitSlop={6}
                >
                  <Text style={styles.stepButtonText}>+</Text>
                </Pressable>
              </View>
            </View>
            <Text
              style={difference === 0 ? styles.muted : styles.warning}
              testID={`day-status-${target.exerciseId}`}
            >
              {difference === 0
                ? `${placed} of ${weekly} weekly sets placed`
                : difference < 0
                  ? `${placed} of ${weekly} weekly sets placed · ${-difference} left to place`
                  : `${placed} of ${weekly} weekly sets placed · ${difference} over`}
            </Text>
            {difference !== 0 && placed > 0 && (
              <Pressable
                onPress={() => matchWeeklyTarget(target.exerciseId, placed)}
                accessibilityRole="button"
                accessibilityLabel={`Make ${exercise.name}'s weekly target ${placed}`}
                style={styles.matchButton}
                hitSlop={8}
              >
                <Text style={styles.smallButtonText}>{`Make weekly target ${placed}`}</Text>
              </Pressable>
            )}
          </View>
        );
      })}

      <Pressable onPress={handleSave} accessibilityRole="button" accessibilityLabel="Save" style={styles.saveButton}>
        <Text style={styles.saveButtonText}>Save</Text>
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.background,
  },
  content: {
    padding: 16,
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
  stepper: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  stepButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.filterChip.background,
  },
  stepButtonDisabled: {
    opacity: 0.4,
  },
  stepButtonText: {
    fontSize: 20,
    fontWeight: '600',
    color: colors.text,
  },
  stepValue: {
    ...typography.cardTitle,
    color: colors.text,
    minWidth: 20,
    textAlign: 'center',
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
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: colors.filterChip.background,
  },
  saveButton: {
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.text,
    borderRadius: 10,
    paddingVertical: 14,
    marginTop: 4,
  },
  saveButtonText: {
    ...typography.label,
    color: colors.cardBackground,
    fontWeight: '600',
  },
});
