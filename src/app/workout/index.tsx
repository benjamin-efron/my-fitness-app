import { useCallback, useMemo, useRef, useState } from 'react';
import { router, useFocusEffect } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { WorkoutExerciseLogger } from '@/components/WorkoutExerciseLogger';
import type { TypedValue } from '@/components/WorkoutExerciseLogger';
import { colors, typography } from '@/constants/theme';
import { currentTime } from '@/data/clock';
import { loadExercises } from '@/data/exercises';
import type { Exercise } from '@/data/exercises';
import { weekLine } from '@/data/flexibleWeek';
import type { WeekAdjustment } from '@/data/flexibleWeek';
import { getProgram } from '@/data/programStorage';
import type { Program, ProgramDay } from '@/data/programStorage';
import {
  countSets,
  firstUnfinishedExerciseId,
  formatSets,
  isExerciseDone,
  startWorkout,
  withCardAdded,
  withCardCompleted,
  withCardReps,
  withCardWeight,
  withSetUndone,
  workoutProgress,
} from '@/data/workout';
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
 *   or points to the Program Builder or the Day Plan when there are no days
 *   to pick.
 * - Starting a day copies its plan into a new unfinished workout, saved at
 *   once and after every tap, so closing the app loses nothing. Opening the
 *   screen with one saved goes straight back to it.
 * - Finishing saves it to the list of finished workouts and shows what was
 *   saved.
 *
 * Everything is a tap; the keyboard opens only when the user asks to type
 * a weight or reps (see `WorkoutExerciseLogger`).
 */
export default function WorkoutScreen() {
  const [exercises] = useState<Exercise[]>(() => loadExercises());
  const [loaded, setLoaded] = useState(false);
  const [program, setProgram] = useState<Program | null>(null);
  const [week, setWeek] = useState<WeekAdjustment | null>(null);
  const [workout, setWorkout] = useState<Workout | null>(null);
  const [saved, setSaved] = useState<FinishedWorkout | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);
  const [question, setQuestion] = useState<'finish' | 'discard' | null>(null);
  // A second tap on Save or Discard while the first is still being stored
  // would save the workout twice.
  const busy = useRef(false);

  // Read again whenever the screen comes back into view: "Plan days" and
  // "Program Builder" push screens on top of this one, and coming back should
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
        setOpenId(current ? firstUnfinishedExerciseId(current) : null);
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
    setQuestion(null);
    setOpenId(next.exercises[0].exerciseId);
    apply(next);
  }

  function toggle(exerciseId: string) {
    setOpenId((previous) => (previous === exerciseId ? null : exerciseId));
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
      setQuestion(null);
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
      setOpenId(null);
      setQuestion(null);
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
    return <View style={styles.screen} />;
  }

  if (saved) {
    const loggedSets = workoutProgress(saved).loggedSets;
    return (
      <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
        <Text style={styles.title}>Workout saved</Text>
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
    const progress = workoutProgress(workout);
    return (
      // Buttons take a tap even while a typed value has the keyboard open,
      // dragging closes the keyboard, and the keyboard's height is added to
      // the scroll area so the field can be scrolled above it.
      <ScrollView
        style={styles.screen}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        automaticallyAdjustKeyboardInsets
      >
        <Text style={styles.progress} testID="workout-progress">
          {`Day ${workout.dayNumber} · ${progress.loggedSets} of ${countSets(progress.plannedSets)} · ${progress.exercisesDone} of ${progress.exerciseCount} exercises done`}
        </Text>

        {workout.exercises.map((exercise) => {
          const { exerciseId } = exercise;
          const isOpen = exerciseId === openId;
          const done = isExerciseDone(exercise);
          const status = `${done ? 'Done · ' : ''}${exercise.sets.length} of ${countSets(exercise.plannedSets)}`;
          return (
            <View key={exerciseId} style={[styles.card, done && !isOpen && styles.cardDone]} testID={`workout-exercise-${exerciseId}`}>
              <Pressable
                onPress={() => toggle(exerciseId)}
                accessibilityRole="button"
                accessibilityLabel={`${exercise.name}, ${status}`}
                accessibilityState={{ expanded: isOpen }}
                style={styles.cardHeader}
              >
                <Text style={styles.exerciseName}>{exercise.name}</Text>
                <Text style={done ? styles.statusDone : styles.status} testID={`workout-status-${exerciseId}`}>
                  {status}
                </Text>
              </Pressable>
              {isOpen && (
                <WorkoutExerciseLogger
                  key={exerciseId}
                  exercise={exercise}
                  onCardReps={(cardIndex, reps, typed) =>
                    apply(withCardReps(withTyped(workout, exerciseId, typed), exerciseId, cardIndex, reps))
                  }
                  onCardWeight={(cardIndex, weight, typed) =>
                    apply(withCardWeight(withTyped(workout, exerciseId, typed), exerciseId, cardIndex, weight))
                  }
                  onComplete={(cardIndex, typed) =>
                    apply(withCardCompleted(withTyped(workout, exerciseId, typed), exerciseId, cardIndex))
                  }
                  onUndo={(setIndex, typed) => apply(withSetUndone(withTyped(workout, exerciseId, typed), exerciseId, setIndex))}
                  onAddSet={(typed) => apply(withCardAdded(withTyped(workout, exerciseId, typed), exerciseId))}
                />
              )}
            </View>
          );
        })}

        {question === null && (
          <View style={styles.actions}>
            <Pressable
              onPress={() => setQuestion('finish')}
              accessibilityRole="button"
              accessibilityLabel="Finish workout"
              style={styles.primaryButton}
            >
              <Text style={styles.primaryButtonText}>Finish workout</Text>
            </Pressable>
            <Pressable
              onPress={() => setQuestion('discard')}
              accessibilityRole="button"
              accessibilityLabel="Discard workout"
              style={styles.secondaryButton}
            >
              <Text style={styles.secondaryButtonText}>Discard workout</Text>
            </Pressable>
          </View>
        )}

        {question === 'finish' && (
          <View style={styles.card}>
            <Text style={styles.body}>
              {progress.loggedSets > 0
                ? `Save this workout? ${progress.loggedSets} of ${progress.plannedSets} planned sets logged.`
                : "No sets logged yet, so there's nothing to save."}
            </Text>
            <View style={styles.questionButtons}>
              <Pressable
                onPress={() => setQuestion(null)}
                accessibilityRole="button"
                accessibilityLabel="Keep going"
                style={[styles.secondaryButton, styles.questionButton]}
              >
                <Text style={styles.secondaryButtonText}>Keep going</Text>
              </Pressable>
              {progress.loggedSets > 0 ? (
                <Pressable
                  onPress={save}
                  accessibilityRole="button"
                  accessibilityLabel="Save workout"
                  style={[styles.primaryButton, styles.questionButton]}
                >
                  <Text style={styles.primaryButtonText}>Save workout</Text>
                </Pressable>
              ) : (
                <Pressable
                  onPress={discard}
                  accessibilityRole="button"
                  accessibilityLabel="Discard workout"
                  style={[styles.primaryButton, styles.questionButton]}
                >
                  <Text style={styles.primaryButtonText}>Discard workout</Text>
                </Pressable>
              )}
            </View>
          </View>
        )}

        {question === 'discard' && (
          <View style={styles.card}>
            <Text style={styles.body}>{"Discard this workout? Its logged sets won't be saved."}</Text>
            <View style={styles.questionButtons}>
              <Pressable
                onPress={() => setQuestion(null)}
                accessibilityRole="button"
                accessibilityLabel="Keep going"
                style={[styles.secondaryButton, styles.questionButton]}
              >
                <Text style={styles.secondaryButtonText}>Keep going</Text>
              </Pressable>
              <Pressable
                onPress={discard}
                accessibilityRole="button"
                accessibilityLabel="Discard"
                style={[styles.primaryButton, styles.questionButton]}
              >
                <Text style={styles.primaryButtonText}>Discard</Text>
              </Pressable>
            </View>
          </View>
        )}
      </ScrollView>
    );
  }

  if (!hasKnownExercise) {
    return (
      <View style={[styles.screen, styles.content]}>
        <Text style={styles.body}>No program yet — build one to start a workout.</Text>
        <Pressable
          onPress={() => router.push('/program')}
          accessibilityRole="button"
          accessibilityLabel="Program Builder"
          style={styles.primaryButton}
        >
          <Text style={styles.primaryButtonText}>Program Builder</Text>
        </Pressable>
      </View>
    );
  }

  if (!isSplit) {
    return (
      <View style={[styles.screen, styles.content]}>
        <Text style={styles.body}>{"Your program isn't split into days yet. Split it into days to start a workout."}</Text>
        <Pressable
          onPress={() => router.push('/program/days')}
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
      <Text style={styles.title}>Pick a day</Text>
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
  title: {
    ...typography.cardTitle,
    color: colors.text,
  },
  weekLine: {
    ...typography.label,
    color: colors.text,
    fontWeight: '600',
  },
  progress: {
    ...typography.label,
    color: colors.textMuted,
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
  cardDone: {
    opacity: 0.6,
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
  statusDone: {
    ...typography.label,
    color: colors.calibratedBadge.text,
    fontWeight: '600',
  },
  actions: {
    gap: 10,
    marginTop: 4,
  },
  questionButtons: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 4,
  },
  questionButton: {
    flex: 1,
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
});

/** Uses a value typed but not yet Set, as Set would, before the tap it came with. */
function withTyped(workout: Workout, exerciseId: string, typed: TypedValue | null): Workout {
  if (!typed) {
    return workout;
  }
  return 'weight' in typed
    ? withCardWeight(workout, exerciseId, typed.cardIndex, typed.weight)
    : withCardReps(workout, exerciseId, typed.cardIndex, typed.reps);
}
