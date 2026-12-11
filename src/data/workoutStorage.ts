import AsyncStorage from '@react-native-async-storage/async-storage';

import type { FinishedWorkout, LoggedSet, Workout, WorkoutExercise } from './workout';

const CURRENT_KEY = 'currentWorkout';
const FINISHED_KEY = 'workouts';

/**
 * Every read and write of the two workout keys waits for the ones before
 * it. The workout screen saves after every tap without waiting, so without
 * this a slow save could land after the finish or discard that followed
 * it and bring the workout back.
 */
let queue: Promise<unknown> = Promise.resolve();

function inOrder<T>(task: () => Promise<T>): Promise<T> {
  const result = queue.then(task, task);
  queue = result.catch(() => undefined);
  return result;
}

/** Saves the unfinished workout, replacing any before it. */
export function saveCurrentWorkout(workout: Workout): Promise<void> {
  return inOrder(() => AsyncStorage.setItem(CURRENT_KEY, JSON.stringify(workout)));
}

/** The unfinished workout, or `null` when there is none or what's saved doesn't fit. */
export function getCurrentWorkout(): Promise<Workout | null> {
  return inOrder(async () => readWorkout(parse(await AsyncStorage.getItem(CURRENT_KEY))));
}

/** Throws the unfinished workout away without saving it. */
export function discardCurrentWorkout(): Promise<void> {
  return inOrder(() => AsyncStorage.removeItem(CURRENT_KEY));
}

/** Finished workouts, oldest first. Entries that don't fit are left out. */
export function getFinishedWorkouts(): Promise<FinishedWorkout[]> {
  return inOrder(readFinished);
}

/**
 * Stamps the workout with the time it finished, adds it to the end of the
 * finished workouts, and clears the unfinished one. Returns what was saved.
 */
export function finishWorkout(workout: Workout): Promise<FinishedWorkout> {
  return inOrder(async () => {
    const finished: FinishedWorkout = { ...workout, finishedAt: new Date().toISOString() };
    const list = await readFinished();
    await AsyncStorage.setItem(FINISHED_KEY, JSON.stringify([...list, finished]));
    await AsyncStorage.removeItem(CURRENT_KEY);
    return finished;
  });
}

async function readFinished(): Promise<FinishedWorkout[]> {
  const stored = parse(await AsyncStorage.getItem(FINISHED_KEY));
  if (!Array.isArray(stored)) {
    return [];
  }
  return stored.flatMap((entry: unknown): FinishedWorkout[] => {
    const workout = readWorkout(entry);
    const finishedAt = isRecord(entry) ? entry.finishedAt : undefined;
    return workout && typeof finishedAt === 'string' ? [{ ...workout, finishedAt }] : [];
  });
}

function parse(raw: string | null): unknown {
  if (raw === null) {
    return null;
  }
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** A number or null, as the program allows for reps and weight. */
function isOptionalNumber(value: unknown): value is number | null {
  return value === null || (typeof value === 'number' && Number.isFinite(value));
}

function isWholeNumber(value: unknown, minimum: number): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= minimum;
}

function readSet(value: unknown): LoggedSet | null {
  if (!isRecord(value)) {
    return null;
  }
  const { reps, weight } = value;
  if (!isWholeNumber(reps, 1) || !isOptionalNumber(weight)) {
    return null;
  }
  return { reps, weight };
}

function readExercise(value: unknown): WorkoutExercise | null {
  if (!isRecord(value)) {
    return null;
  }
  const { exerciseId, name, plannedSets, plannedReps, plannedWeight, weight, sets } = value;
  if (typeof exerciseId !== 'string' || typeof name !== 'string' || !isWholeNumber(plannedSets, 0)) {
    return null;
  }
  if (!isOptionalNumber(plannedReps) || !isOptionalNumber(plannedWeight) || !isOptionalNumber(weight)) {
    return null;
  }
  if (!Array.isArray(sets)) {
    return null;
  }
  const readSets = sets.map(readSet);
  if (readSets.some((set) => set === null)) {
    return null;
  }
  return {
    exerciseId,
    name,
    plannedSets,
    plannedReps,
    plannedWeight,
    weight,
    sets: readSets.filter((set): set is LoggedSet => set !== null),
  };
}

/**
 * Checks a saved workout has the shape the app expects, keeping only the
 * fields it knows. Anything that doesn't fit, including a workout with no
 * exercises, reads as `null`, so an old or broken save starts fresh rather
 * than crashing a screen.
 */
function readWorkout(value: unknown): Workout | null {
  if (!isRecord(value)) {
    return null;
  }
  const { dayNumber, startedAt, exercises } = value;
  if (!isWholeNumber(dayNumber, 1) || typeof startedAt !== 'string') {
    return null;
  }
  if (!Array.isArray(exercises) || exercises.length === 0) {
    return null;
  }
  const readExercises = exercises.map(readExercise);
  if (readExercises.some((exercise) => exercise === null)) {
    return null;
  }
  return {
    dayNumber,
    startedAt,
    exercises: readExercises.filter((exercise): exercise is WorkoutExercise => exercise !== null),
  };
}
