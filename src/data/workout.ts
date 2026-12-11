import { FALLBACK_REPS } from './dayPlan';
import type { Exercise } from './exercises';
import type { Program } from './programStorage';

/** How much − and + change the weight by, in lbs. */
export const WEIGHT_STEP = 5;

/** How many rep buttons an exercise offers: the planned reps and two either side. */
export const REP_OPTION_COUNT = 5;

/** One set as it was done. */
export type LoggedSet = {
  reps: number; // a whole number, 1 or more
  weight: number | null; // lbs; null for no weight
};

/** One exercise of a workout: a copy of its plan for the day, and the sets logged so far. */
export type WorkoutExercise = {
  exerciseId: string;
  name: string; // as it was when the workout started
  plannedSets: number;
  plannedReps: number | null;
  plannedWeight: number | null; // lbs
  weight: number | null; // lbs; the weight the next set is logged at
  sets: LoggedSet[]; // in the order logged
};

/**
 * A workout of one program day. It holds its own copy of the day's plan,
 * so it never changes when the program does.
 */
export type Workout = {
  dayNumber: number; // 1 for Day 1
  startedAt: string; // ISO 8601
  exercises: WorkoutExercise[];
};

export type FinishedWorkout = Workout & {
  finishedAt: string; // ISO 8601
};

/**
 * A new workout for one day of the program (`dayIndex` 0 is Day 1): each
 * exercise on the day, in the day's order, with the day's sets and the
 * weekly target's reps and weight copied in. Exercises missing from the
 * exercise database, or from the weekly targets, are left out.
 */
export function startWorkout(
  program: Program,
  dayIndex: number,
  exercisesById: Map<string, Exercise>,
  startedAt: string
): Workout {
  const targetsById = new Map(program.exercises.map((target) => [target.exerciseId, target]));
  const day = program.days[dayIndex] ?? { exercises: [] };
  const exercises = day.exercises.flatMap((entry): WorkoutExercise[] => {
    const exercise = exercisesById.get(entry.exerciseId);
    const target = targetsById.get(entry.exerciseId);
    if (!exercise || !target) {
      return [];
    }
    return [
      {
        exerciseId: entry.exerciseId,
        name: exercise.name,
        plannedSets: entry.sets,
        plannedReps: target.reps,
        plannedWeight: target.weight,
        weight: target.weight,
        sets: [],
      },
    ];
  });
  return { dayNumber: dayIndex + 1, startedAt, exercises };
}

/** The rep buttons: the planned reps and two either side, never below 1, centred on 10 with no plan. */
export function repOptions(plannedReps: number | null): number[] {
  const centre = plannedReps !== null && plannedReps > 0 ? Math.round(plannedReps) : FALLBACK_REPS;
  const first = Math.max(1, centre - Math.floor(REP_OPTION_COUNT / 2));
  return Array.from({ length: REP_OPTION_COUNT }, (_, index) => first + index);
}

function withExercise(workout: Workout, exerciseId: string, change: (exercise: WorkoutExercise) => WorkoutExercise): Workout {
  return {
    ...workout,
    exercises: workout.exercises.map((exercise) => (exercise.exerciseId === exerciseId ? change(exercise) : exercise)),
  };
}

/** Logs one set of `reps` at the exercise's current weight. The plan doesn't limit how many. */
export function withSetLogged(workout: Workout, exerciseId: string, reps: number): Workout {
  return withExercise(workout, exerciseId, (exercise) => ({
    ...exercise,
    sets: [...exercise.sets, { reps, weight: exercise.weight }],
  }));
}

/** Takes back the exercise's last logged set, if it has one. */
export function withLastSetRemoved(workout: Workout, exerciseId: string): Workout {
  return withExercise(workout, exerciseId, (exercise) => ({ ...exercise, sets: exercise.sets.slice(0, -1) }));
}

/** Sets the weight later sets are logged at. Sets already logged keep theirs. */
export function withWeight(workout: Workout, exerciseId: string, weight: number | null): Workout {
  return withExercise(workout, exerciseId, (exercise) => ({ ...exercise, weight }));
}

/** One step of − or +: 5 lbs, never below 0. + from no weight gives 5; − from no weight stays at no weight. */
export function steppedWeight(weight: number | null, change: 1 | -1): number | null {
  if (weight === null) {
    return change === 1 ? WEIGHT_STEP : null;
  }
  return Math.max(0, weight + change * WEIGHT_STEP);
}

/**
 * Reads a typed weight. Blank means no weight. A comma counts as a decimal
 * point, since some keypads have one. Anything that isn't a number of 0 or
 * more is not valid.
 */
export function parseTypedWeight(text: string): { valid: true; weight: number | null } | { valid: false } {
  const trimmed = text.trim().replace(',', '.');
  if (trimmed === '') {
    return { valid: true, weight: null };
  }
  const weight = Number(trimmed);
  if (!Number.isFinite(weight) || weight < 0) {
    return { valid: false };
  }
  return { valid: true, weight };
}

/** Reads typed reps: a whole number of 1 or more, or `null` when it isn't one. */
export function parseTypedReps(text: string): number | null {
  const trimmed = text.trim();
  if (trimmed === '') {
    return null;
  }
  const reps = Number(trimmed);
  return Number.isInteger(reps) && reps >= 1 ? reps : null;
}

/** Whether an exercise's logged sets have reached its planned sets. */
export function isExerciseDone(exercise: WorkoutExercise): boolean {
  return exercise.sets.length >= exercise.plannedSets;
}

export type WorkoutProgress = {
  loggedSets: number;
  plannedSets: number;
  exercisesDone: number;
  exerciseCount: number;
};

export function workoutProgress(workout: Workout): WorkoutProgress {
  return {
    loggedSets: workout.exercises.reduce((total, exercise) => total + exercise.sets.length, 0),
    plannedSets: workout.exercises.reduce((total, exercise) => total + exercise.plannedSets, 0),
    exercisesDone: workout.exercises.filter(isExerciseDone).length,
    exerciseCount: workout.exercises.length,
  };
}

/** The exercise to open: the first that isn't done, or the first when all are. */
export function firstUnfinishedExerciseId(workout: Workout): string | null {
  const next = workout.exercises.find((exercise) => !isExerciseDone(exercise)) ?? workout.exercises[0];
  return next?.exerciseId ?? null;
}

/** "1 set", "3 sets". */
export function countSets(count: number): string {
  return `${count} ${count === 1 ? 'set' : 'sets'}`;
}

/** "Plan: 3 sets · 10 reps · 135 lbs", with — for missing reps or weight. */
export function formatPlan(exercise: WorkoutExercise): string {
  const reps = exercise.plannedReps ?? '—';
  const weight = exercise.plannedWeight ?? '—';
  return `Plan: ${countSets(exercise.plannedSets)} · ${reps} reps · ${weight} lbs`;
}

/** "135 lbs", or "No weight". */
export function formatWeight(weight: number | null): string {
  return weight === null ? 'No weight' : `${weight} lbs`;
}

/** "10 × 135 lbs, 8 reps": each set's reps and weight, or reps only with no weight. */
export function formatSets(sets: LoggedSet[]): string {
  return sets.map((set) => (set.weight === null ? `${set.reps} reps` : `${set.reps} × ${set.weight} lbs`)).join(', ');
}
