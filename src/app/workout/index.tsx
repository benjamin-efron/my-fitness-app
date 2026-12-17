import { useCallback, useMemo, useRef, useState } from 'react';
import { router, Stack, useFocusEffect } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { WorkoutLog } from '@/components/WorkoutLog';
import { colors, typography } from '@/constants/theme';
import { currentTime } from '@/data/clock';
import { loadExercises } from '@/data/exercises';
import type { Exercise } from '@/data/exercises';
import { weekLine } from '@/data/flexibleWeek';
import type { WeekAdjustment } from '@/data/flexibleWeek';
import { getProgram } from '@/data/programStorage';
import type { Program, ProgramDay } from '@/data/programStorage';
import { countSets, formatSets, startWorkout } from '@/data/workout';
import type { FinishedWorkout, Workout } from '@/data/workout';
import { getWeek } from '@/data/weekStorage';
import { discardCurrentWorkout, finishWorkout, getCurrentWorkout, saveCurrentWorkout } from '@/data/workoutStorage';

/** The stored program, or `null` when there is none or it can't be read, so broken saved data can't crash this screen. */
async function readProgram(): Promise<Program | null> {
  try {
    return await getProgram();
  } catch {
    return null;
  }
}

/**
 * `/workout` — logs a workout while it's being done. One screen with three
 * states, so Back always goes home:
 *
 * - With no unfinished workout, it asks which of the program's days to do,
 *   or this week's days when a light or big week is saved (see `/week`),
 *   or points to Program, or its days, when there are no days
 *   to pick.
 * - Starting a day copies its plan into a new unfinished workout, saved at
 *   once and after every tap, so closing the app loses nothing. Opening the
 *   screen with one saved goes straight back to it. `WorkoutLog` logs it.
 * - Finishing saves it to the list of finished workouts and shows what was
 *   saved.
 */
export default function WorkoutScreen() {
  const [exercises] = useState<Exercise[]>(() => loadExercises());
  const [loaded, setLoaded] = useState(false);
  const [program, setProgram] = useState<Program | null>(null);
  const [week, setWeek] = useState<WeekAdjustment | null>(null);
  const [workout, setWorkout] = useState<Workout | null>(null);
  const [saved, setSaved] = useState<FinishedWorkout | null>(null);
  // A second tap on Save or Discard while the first is still being stored
  // would save the workout twice.
  const busy = useRef(false);

  // Read again whenever the screen comes back into view: "Plan days" and
  // "Program" push screens on top of this one, and coming back should
  // show the program as they left it.
  useFocusEffect(
    useCallback(() => {
      let cancelled = false;

      async function load() {
        const [current, stored, thisWeek] = await Promise.all([getCurrentWorkout(), readProgram(), getWeek(currentTime())]);
        if (cancelled) {
          return;
        }
        setProgram(stored);
        setWeek(thisWeek);
        setWorkout(current);
        setLoaded(true);
      }

      load();

      return () => {
        cancelled = true;
      };
    }, [])
  );

  const exercisesById = useMemo(() => new Map(exercises.map((exercise) => [exercise.id, exercise])), [exercises]);
  const hasKnownExercise = program ? program.exercises.some((target) => exercisesById.has(target.exerciseId)) : false;
  // Each day's exercises that are in the exercise database and the weekly
  // targets, as the picker lists them and a started workout holds them.
  const listDays = useCallback(
    (days: ProgramDay[]) => {
      const targets = new Set((program?.exercises ?? []).map((target) => target.exerciseId));
      return days.map((day) =>
        day.exercises.flatMap((entry) => {
          const exercise = exercisesById.get(entry.exerciseId);
          return exercise && targets.has(entry.exerciseId)
            ? [{ exerciseId: entry.exerciseId, name: exercise.name, sets: entry.sets }]
            : [];
        })
      );
    },
    [program, exercisesById]
  );
  const programDays = useMemo(() => listDays(program?.days ?? []), [listDays, program]);
  const isSplit = programDays.some((entries) => entries.length > 0);
  // This week's light or big week, when one is saved and still has something
  // in the program to do; otherwise the program's own days.
  const weekDays = useMemo(() => (week ? listDays(week.days) : null), [listDays, week]);
  const usesWeek = isSplit && weekDays !== null && weekDays.some((entries) => entries.length > 0);
  const pickDays = usesWeek && weekDays ? weekDays : programDays;
  const sourceDays: ProgramDay[] = usesWeek && week ? week.days : (program?.days ?? []);

  /** Shows a changed workout and saves it. Saves are queued in order, so nothing waits for them. */
  function apply(next: Workout) {
    // A tap while Save or Discard is being stored would queue a save behind
    // it and bring the workout back, so it's ignored.
    if (busy.current) {
      return;
    }
    setWorkout(next);
    saveCurrentWorkout(next);
  }

  function start(dayIndex: number) {
    if (!program) {
      return;
    }
    const next = startWorkout({ ...program, days: sourceDays }, dayIndex, exercisesById, new Date().toISOString());
    if (next.exercises.length === 0) {
      return;
    }
    setSaved(null);
    apply(next);
  }

  async function save() {
    if (!workout || busy.current) {
      return;
    }
    busy.current = true;
    try {
      const record = await finishWorkout(workout);
      setSaved(record);
      setWorkout(null);
    } finally {
      busy.current = false;
    }
  }

  async function discard() {
    if (busy.current) {
      return;
    }
    busy.current = true;
    try {
      await discardCurrentWorkout();
      setWorkout(null);
    } finally {
      busy.current = false;
    }
  }

  function leave() {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/');
    }
  }

  if (!loaded) {
    return (
      <View style={styles.screen}>
        <Stack.Screen options={{ title: '' }} />
      </View>
    );
  }

  if (saved) {
    const loggedSets = saved.exercises.reduce((total, exercise) => total + exercise.sets.length, 0);
    return (
      <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
        <Stack.Screen options={{ title: 'Workout saved' }} />
        <Text style={styles.body}>{`Day ${saved.dayNumber} · ${countSets(loggedSets)} logged`}</Text>
        <View style={styles.card}>
          {saved.exercises.map((exercise) => (
            <Text key={exercise.exerciseId} style={styles.body}>
              {`${exercise.name}: ${exercise.sets.length > 0 ? formatSets(exercise.sets) : 'skipped'}`}
            </Text>
          ))}
        </View>
        <Pressable onPress={leave} accessibilityRole="button" accessibilityLabel="Done" style={styles.primaryButton}>
          <Text style={styles.primaryButtonText}>Done</Text>
        </Pressable>
      </ScrollView>
    );
  }

  if (workout) {
    return (
      <>
        <Stack.Screen options={{ title: `Day ${workout.dayNumber}` }} />
        <WorkoutLog workout={workout} onChange={apply} onSave={save} onDiscard={discard} />
      </>
    );
  }

  if (!hasKnownExercise) {
    return (
      <View style={[styles.screen, styles.content]}>
        <Stack.Screen options={{ title: 'Workout' }} />
        <Text style={styles.body}>No program yet — build one to start a workout.</Text>
        <Pressable
          onPress={() => router.push('/program')}
          accessibilityRole="button"
          accessibilityLabel="Program"
          style={styles.primaryButton}
        >
          <Text style={styles.primaryButtonText}>Program</Text>
        </Pressable>
      </View>
    );
  }

  if (!isSplit) {
    return (
      <View style={[styles.screen, styles.content]}>
        <Stack.Screen options={{ title: 'Workout' }} />
        <Text style={styles.body}>{"Your program isn't split into days yet. Split it into days to start a workout."}</Text>
        <Pressable
          onPress={() => router.push('/program?tab=days')}
          accessibilityRole="button"
          accessibilityLabel="Plan days"
          style={styles.primaryButton}
        >
          <Text style={styles.primaryButtonText}>Plan days</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <Stack.Screen options={{ title: 'Pick a day' }} />
      {usesWeek && week && (
        <Text style={styles.weekLine} testID="pick-day-week">
          {weekLine(week)}
        </Text>
      )}
      {pickDays.map((entries, index) => {
        const number = index + 1;
        const empty = entries.length === 0;
        const total = entries.reduce((sum, entry) => sum + entry.sets, 0);
        return (
          <Pressable
            key={index}
            onPress={() => start(index)}
            disabled={empty}
            accessibilityRole="button"
            accessibilityLabel={`Start Day ${number}`}
            accessibilityState={{ disabled: empty }}
            style={[styles.card, empty && styles.cardEmpty]}
          >
            <View style={styles.cardHeader}>
              <Text style={styles.exerciseName}>{`Day ${number}`}</Text>
              {!empty && (
                <Text style={styles.status} testID={`pick-day-total-${number}`}>
                  {countSets(total)}
                </Text>
              )}
            </View>
            {empty ? (
              <Text style={styles.muted}>Nothing on this day.</Text>
            ) : (
              entries.map((entry) => (
                <Text key={entry.exerciseId} style={styles.body}>
                  {`${entry.name} · ${countSets(entry.sets)}`}
                </Text>
              ))
            )}
          </Pressable>
        );
      })}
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
  weekLine: {
    ...typography.label,
    color: colors.text,
    fontWeight: '600',
  },
  body: {
    ...typography.label,
    color: colors.text,
  },
  muted: {
    ...typography.label,
    color: colors.textMuted,
  },
  card: {
    backgroundColor: colors.cardBackground,
    borderRadius: 12,
    padding: 16,
    gap: 6,
  },
  cardEmpty: {
    opacity: 0.5,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  exerciseName: {
    ...typography.cardTitle,
    color: colors.text,
    flexShrink: 1,
  },
  status: {
    ...typography.label,
    color: colors.textMuted,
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
