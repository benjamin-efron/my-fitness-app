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

/** One set of an unfinished workout, logged or still to do. Its number is its place in the exercise's list. */
export type WorkoutSet = {
  reps: number | null; // a whole number, 1 or more; null when not picked yet, which a logged set never is
  weight: number | null; // lbs; null for no weight
  done: boolean;
};

/** One exercise's plan for the day, copied when the workout started. */
type ExercisePlan = {
  exerciseId: string;
  name: string; // as it was when the workout started
  plannedSets: number;
  plannedReps: number | null;
  plannedWeight: number | null; // lbs
};

/** One exercise of a finished workout: its plan, and the sets logged, in order. */
export type LoggedExercise = ExercisePlan & { sets: LoggedSet[] };

/** One exercise of an unfinished workout. Sets are never removed, so there are at least as many as planned. */
export type WorkoutExercise = ExercisePlan & { sets: WorkoutSet[] };

/**
 * A workout of one program day. It holds its own copy of the day's plan,
 * so it never changes when the program does.
 */
export type Workout = {
  dayNumber: number; // 1 for Day 1
  startedAt: string; // ISO 8601
  exercises: WorkoutExercise[];
};

/** A finished workout keeps only what was done. */
export type FinishedWorkout = {
  dayNumber: number;
  startedAt: string; // ISO 8601
  finishedAt: string; // ISO 8601
  exercises: LoggedExercise[];
};

/** Reps a set can start at: a whole number of 1 or more, or not picked. */
function startingReps(reps: number | null): number | null {
  return reps !== null && Number.isInteger(reps) && reps >= 1 ? reps : null;
}

/**
 * A new workout for one day of the program (`dayIndex` 0 is Day 1): each
 * exercise on the day, in the day's order, with the day's sets and the
 * weekly target's reps and weight copied in, and a set to do for each
 * planned set. Exercises missing from the exercise database, or from the
 * weekly targets, are left out.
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
    const set: WorkoutSet = { reps: startingReps(target.reps), weight: target.weight, done: false };
    return [
      {
        exerciseId: entry.exerciseId,
        name: exercise.name,
        plannedSets: entry.sets,
        plannedReps: target.reps,
        plannedWeight: target.weight,
        sets: Array.from({ length: entry.sets }, () => ({ ...set })),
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

/**
 * A set's rep buttons: the five around the plan, then the set's own reps
 * when they aren't among them (typed with Other), so the picked number is
 * always visible.
 */
export function setRepOptions(plannedReps: number | null, reps: number | null): number[] {
  const options = repOptions(plannedReps);
  return reps === null || options.includes(reps) ? options : [...options, reps];
}

/** The workout with one of its exercises replaced by a changed copy. */
export function withExercise(workout: Workout, changed: WorkoutExercise): Workout {
  return {
    ...workout,
    exercises: workout.exercises.map((exercise) => (exercise.exerciseId === changed.exerciseId ? changed : exercise)),
  };
}

function withSet(exercise: WorkoutExercise, index: number, change: Partial<WorkoutSet>): WorkoutExercise {
  return { ...exercise, sets: exercise.sets.map((set, at) => (at === index ? { ...set, ...change } : set)) };
}

/** Changes the reps of one set, logged or not. */
export function withReps(exercise: WorkoutExercise, index: number, reps: number): WorkoutExercise {
  return withSet(exercise, index, { reps });
}

/**
 * Changes the weight of one set. When it's still to do, so do the later
 * sets still to do, since the rest of an exercise is usually done at the
 * new weight. Correcting a logged set changes only that set.
 */
export function withWeight(exercise: WorkoutExercise, index: number, weight: number | null): WorkoutExercise {
  if (exercise.sets[index]?.done) {
    return withSet(exercise, index, { weight });
  }
  return { ...exercise, sets: exercise.sets.map((set, at) => (at >= index && !set.done ? { ...set, weight } : set)) };
}

/** Logs a set at its reps and weight. One with no reps picked can't be completed. */
export function withSetCompleted(exercise: WorkoutExercise, index: number): WorkoutExercise {
  return exercise.sets[index]?.reps == null ? exercise : withSet(exercise, index, { done: true });
}

/** Makes a logged set one still to do, with the reps and weight it was logged at. */
export function withSetTakenBack(exercise: WorkoutExercise, index: number): WorkoutExercise {
  return withSet(exercise, index, { done: false });
}

/**
 * Adds a set to do at the end, copying the last one still to do, or the
 * last one logged when none are left: the likeliest next set when going
 * past the plan.
 */
export function withSetAdded(exercise: WorkoutExercise): WorkoutExercise {
  const { sets } = exercise;
  const last = sets.filter((set) => !set.done).at(-1) ?? sets.at(-1);
  const added: WorkoutSet = last
    ? { ...last, done: false }
    : { reps: startingReps(exercise.plannedReps), weight: exercise.plannedWeight, done: false };
  return { ...exercise, sets: [...sets, added] };
}

/** The first set still to do, or `null` when every set is logged. */
export function nextSetIndex(exercise: WorkoutExercise): number | null {
  const index = exercise.sets.findIndex((set) => !set.done);
  return index === -1 ? null : index;
}

/** The sets logged, in order. */
export function loggedSets(exercise: WorkoutExercise): LoggedSet[] {
  return exercise.sets.flatMap(({ reps, weight, done }) => (done && reps !== null ? [{ reps, weight }] : []));
}

/** The workout as it's kept once finished: stamped with when it finished, with only its logged sets. */
export function toFinishedWorkout(workout: Workout, finishedAt: string): FinishedWorkout {
  return {
    dayNumber: workout.dayNumber,
    startedAt: workout.startedAt,
    finishedAt,
    exercises: workout.exercises.map((exercise) => ({ ...exercise, sets: loggedSets(exercise) })),
  };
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
  return loggedSets(exercise).length >= exercise.plannedSets;
}

export type WorkoutProgress = {
  loggedSets: number;
  plannedSets: number;
  exercisesDone: number;
  exerciseCount: number;
};

export function workoutProgress(workout: Workout): WorkoutProgress {
  return {
    loggedSets: workout.exercises.reduce((total, exercise) => total + loggedSets(exercise).length, 0),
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

/**
 * The exercise to do after this one: the next that isn't done, in the
 * day's order, coming back round to skipped ones. `null` when all are done.
 */
export function nextExerciseId(workout: Workout, afterId: string): string | null {
  const { exercises } = workout;
  const after = exercises.findIndex((exercise) => exercise.exerciseId === afterId);
  const inOrder = [...exercises.slice(after + 1), ...exercises.slice(0, after + 1)];
  return inOrder.find((exercise) => !isExerciseDone(exercise))?.exerciseId ?? null;
}

/** "1 set", "3 sets". */
export function countSets(count: number): string {
  return `${count} ${count === 1 ? 'set' : 'sets'}`;
}

/** "Plan: 3 sets · 10 reps · 135 lbs", with — for missing reps or weight. */
export function formatPlan(exercise: ExercisePlan): string {
  const reps = exercise.plannedReps ?? '—';
  const weight = exercise.plannedWeight ?? '—';
  return `Plan: ${countSets(exercise.plannedSets)} · ${reps} reps · ${weight} lbs`;
}

/** "135 lbs", or "No weight". */
export function formatWeight(weight: number | null): string {
  return weight === null ? 'No weight' : `${weight} lbs`;
}

/** "10 × 135 lbs", or "8 reps" for a set with no weight, with — for reps not picked yet. */
export function formatSet({ reps, weight }: { reps: number | null; weight: number | null }): string {
  return weight === null ? `${reps ?? '—'} reps` : `${reps ?? '—'} × ${weight} lbs`;
}

/** "10 × 135 lbs, 8 reps": each set as `formatSet` writes it. */
export function formatSets(sets: LoggedSet[]): string {
  return sets.map(formatSet).join(', ');
}
