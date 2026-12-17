import AsyncStorage from '@react-native-async-storage/async-storage';

import { toFinishedWorkout } from './workout';
import type { FinishedWorkout, LoggedExercise, LoggedSet, Workout, WorkoutExercise, WorkoutSet } from './workout';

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
  return inOrder(async () => readCurrentWorkout(parse(await AsyncStorage.getItem(CURRENT_KEY))));
}

/** Throws the unfinished workout away without saving it. */
export function discardCurrentWorkout(): Promise<void> {
  return inOrder(() => AsyncStorage.removeItem(CURRENT_KEY));
}

/** Finished workouts, oldest first. Entries that don't fit are left out. */
export function getFinishedWorkouts(): Promise<FinishedWorkout[]> {
  return inOrder(readFinished);
}

/** Removes every finished workout. The unfinished one, if any, stays. */
export function clearFinishedWorkouts(): Promise<void> {
  return inOrder(() => AsyncStorage.removeItem(FINISHED_KEY));
}

/**
 * Stamps the workout with the time it finished, keeps only its logged sets,
 * adds it to the end of the finished workouts, and clears the unfinished one.
 * Returns what was saved.
 */
export function finishWorkout(workout: Workout): Promise<FinishedWorkout> {
  return inOrder(async () => {
    const finished = toFinishedWorkout(workout, new Date().toISOString());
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
    const workout = readWorkout(entry, readLoggedExercise);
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

function readWorkoutSet(value: unknown): WorkoutSet | null {
  if (!isRecord(value) || typeof value.done !== 'boolean') {
    return null;
  }
  const { reps, weight, done } = value;
  const picked = reps === null && !done ? null : isWholeNumber(reps, 1) ? reps : undefined;
  if (picked === undefined || !isOptionalNumber(weight)) {
    return null;
  }
  return { reps: picked, weight, done };
}

/** An exercise and its plan, with each set read by `readOne`. Fields the app doesn't know are ignored. */
function readExercise<S>(value: unknown, readOne: (entry: unknown) => S | null) {
  if (!isRecord(value)) {
    return null;
  }
  const { exerciseId, name, plannedSets, plannedReps, plannedWeight } = value;
  if (typeof exerciseId !== 'string' || typeof name !== 'string' || !isWholeNumber(plannedSets, 0)) {
    return null;
  }
  if (!isOptionalNumber(plannedReps) || !isOptionalNumber(plannedWeight)) {
    return null;
  }
  const sets = readList(value.sets, readOne);
  return sets === null ? null : { exerciseId, name, plannedSets, plannedReps, plannedWeight, sets };
}

function readLoggedExercise(value: unknown): LoggedExercise | null {
  return readExercise(value, readSet);
}

/**
 * An exercise of the unfinished workout. It always has at least its planned
 * sets, so one with fewer was saved in an older format, which kept the sets
 * still to do in a separate list. Those aren't converted.
 */
function readCurrentExercise(value: unknown): WorkoutExercise | null {
  const exercise = readExercise(value, readWorkoutSet);
  return exercise && exercise.sets.length >= exercise.plannedSets ? exercise : null;
}

/** Every entry read by `read`, or `null` when it isn't a list or any entry doesn't fit. */
function readList<T>(value: unknown, read: (entry: unknown) => T | null): T[] | null {
  if (!Array.isArray(value)) {
    return null;
  }
  const entries = value.map(read);
  return entries.some((entry) => entry === null) ? null : entries.filter((entry): entry is T => entry !== null);
}

function readCurrentWorkout(value: unknown): Workout | null {
  return readWorkout(value, readCurrentExercise);
}

/**
 * Checks a saved workout has the shape the app expects, keeping only the
 * fields it knows. Anything that doesn't fit, including a workout with no
 * exercises, reads as `null`, so an old or broken save starts fresh rather
 * than crashing a screen.
 */
function readWorkout<E>(
  value: unknown,
  readOne: (entry: unknown) => E | null
): { dayNumber: number; startedAt: string; exercises: E[] } | null {
  if (!isRecord(value)) {
    return null;
  }
  const { dayNumber, startedAt, exercises } = value;
  if (!isWholeNumber(dayNumber, 1) || typeof startedAt !== 'string') {
    return null;
  }
  const readExercises = readList(exercises, readOne);
  if (readExercises === null || readExercises.length === 0) {
    return null;
  }
  return { dayNumber, startedAt, exercises: readExercises };
}
