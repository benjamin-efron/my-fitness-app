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

/** A set still to be done. Its reps and weight can change freely until it's completed. */
export type SetCard = {
  reps: number | null; // a whole number, 1 or more; null when not picked yet
  weight: number | null; // lbs; null for no weight
};

/** One exercise as it was done: a copy of its plan for the day, and the sets logged. */
export type LoggedExercise = {
  exerciseId: string;
  name: string; // as it was when the workout started
  plannedSets: number;
  plannedReps: number | null;
  plannedWeight: number | null; // lbs
  sets: LoggedSet[]; // in the order logged
};

/** One exercise of an unfinished workout: what's logged, and the set cards still to be done. */
export type WorkoutExercise = LoggedExercise & {
  cards: SetCard[]; // in order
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

/** A finished workout keeps only what was done: no set cards. */
export type FinishedWorkout = {
  dayNumber: number;
  startedAt: string; // ISO 8601
  finishedAt: string; // ISO 8601
  exercises: LoggedExercise[];
};

/** Reps a card can start at: a whole number of 1 or more, or not picked. */
export function cardReps(reps: number | null): number | null {
  return reps !== null && Number.isInteger(reps) && reps >= 1 ? reps : null;
}

/** One card per planned set not yet logged, at the planned reps and `weight`. */
export function plannedCards(exercise: LoggedExercise, weight: number | null): SetCard[] {
  const count = Math.max(0, exercise.plannedSets - exercise.sets.length);
  return Array.from({ length: count }, () => ({ reps: cardReps(exercise.plannedReps), weight }));
}

/**
 * A new workout for one day of the program (`dayIndex` 0 is Day 1): each
 * exercise on the day, in the day's order, with the day's sets and the
 * weekly target's reps and weight copied in, and a set card for each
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
    const logged: LoggedExercise = {
      exerciseId: entry.exerciseId,
      name: exercise.name,
      plannedSets: entry.sets,
      plannedReps: target.reps,
      plannedWeight: target.weight,
      sets: [],
    };
    return [{ ...logged, cards: plannedCards(logged, target.weight) }];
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
 * A card's rep buttons: the five around the plan, then the card's own reps
 * when they aren't among them (typed with Other), so the picked number is
 * always visible.
 */
export function cardRepOptions(plannedReps: number | null, reps: number | null): number[] {
  const options = repOptions(plannedReps);
  return reps === null || options.includes(reps) ? options : [...options, reps];
}

function withExercise(workout: Workout, exerciseId: string, change: (exercise: WorkoutExercise) => WorkoutExercise): Workout {
  return {
    ...workout,
    exercises: workout.exercises.map((exercise) => (exercise.exerciseId === exerciseId ? change(exercise) : exercise)),
  };
}

/** Picks the reps of one set card. Logs nothing. */
export function withCardReps(workout: Workout, exerciseId: string, cardIndex: number, reps: number): Workout {
  return withExercise(workout, exerciseId, (exercise) => ({
    ...exercise,
    cards: exercise.cards.map((card, index) => (index === cardIndex ? { ...card, reps } : card)),
  }));
}

/**
 * Sets the weight of one set card and every card after it, since the rest
 * of an exercise is usually done at the new weight. Earlier cards and
 * logged sets keep theirs.
 */
export function withCardWeight(workout: Workout, exerciseId: string, cardIndex: number, weight: number | null): Workout {
  return withExercise(workout, exerciseId, (exercise) => ({
    ...exercise,
    cards: exercise.cards.map((card, index) => (index >= cardIndex ? { ...card, weight } : card)),
  }));
}

/**
 * Logs one set card at its reps and weight, at the end of the logged sets,
 * and removes the card. A card with no reps picked can't be completed.
 */
export function withCardCompleted(workout: Workout, exerciseId: string, cardIndex: number): Workout {
  const exercise = workout.exercises.find((entry) => entry.exerciseId === exerciseId);
  const card = exercise?.cards[cardIndex];
  if (!card || card.reps === null) {
    return workout;
  }
  const set: LoggedSet = { reps: card.reps, weight: card.weight };
  return withExercise(workout, exerciseId, (current) => ({
    ...current,
    sets: [...current.sets, set],
    cards: current.cards.filter((_, index) => index !== cardIndex),
  }));
}

/** Takes back any logged set, putting it back as the first set card with its reps and weight. */
export function withSetUndone(workout: Workout, exerciseId: string, setIndex: number): Workout {
  return withExercise(workout, exerciseId, (exercise) => {
    const set = exercise.sets[setIndex];
    if (!set) {
      return exercise;
    }
    return {
      ...exercise,
      sets: exercise.sets.filter((_, index) => index !== setIndex),
      cards: [{ reps: set.reps, weight: set.weight }, ...exercise.cards],
    };
  });
}

/**
 * Adds a set card at the end, copying the last card, or the last logged
 * set when no cards are left, or the plan when there's neither: the
 * likeliest next set when going past the plan.
 */
export function withCardAdded(workout: Workout, exerciseId: string): Workout {
  return withExercise(workout, exerciseId, (exercise) => {
    const last = exercise.cards[exercise.cards.length - 1] ?? exercise.sets[exercise.sets.length - 1];
    const card: SetCard = last
      ? { reps: last.reps, weight: last.weight }
      : { reps: cardReps(exercise.plannedReps), weight: exercise.plannedWeight };
    return { ...exercise, cards: [...exercise.cards, card] };
  });
}

/** The workout as it's kept once finished: stamped with when it finished, with the set cards dropped. */
export function toFinishedWorkout(workout: Workout, finishedAt: string): FinishedWorkout {
  return {
    dayNumber: workout.dayNumber,
    startedAt: workout.startedAt,
    finishedAt,
    exercises: workout.exercises.map(({ exerciseId, name, plannedSets, plannedReps, plannedWeight, sets }) => ({
      exerciseId,
      name,
      plannedSets,
      plannedReps,
      plannedWeight,
      sets,
    })),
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
export function isExerciseDone(exercise: LoggedExercise): boolean {
  return exercise.sets.length >= exercise.plannedSets;
}

export type WorkoutProgress = {
  loggedSets: number;
  plannedSets: number;
  exercisesDone: number;
  exerciseCount: number;
};

export function workoutProgress(workout: { exercises: LoggedExercise[] }): WorkoutProgress {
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
export function formatPlan(exercise: LoggedExercise): string {
  const reps = exercise.plannedReps ?? '—';
  const weight = exercise.plannedWeight ?? '—';
  return `Plan: ${countSets(exercise.plannedSets)} · ${reps} reps · ${weight} lbs`;
}

/** "135 lbs", or "No weight". */
export function formatWeight(weight: number | null): string {
  return weight === null ? 'No weight' : `${weight} lbs`;
}

/** "10 × 135 lbs", or "8 reps" for a set with no weight. */
export function formatSet(set: LoggedSet): string {
  return set.weight === null ? `${set.reps} reps` : `${set.reps} × ${set.weight} lbs`;
}

/** "10 × 135 lbs, 8 reps": each set as `formatSet` writes it. */
export function formatSets(sets: LoggedSet[]): string {
  return sets.map(formatSet).join(', ');
}
