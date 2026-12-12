import AsyncStorage from '@react-native-async-storage/async-storage';

import { plannedCards, toFinishedWorkout } from './workout';
import type { FinishedWorkout, LoggedExercise, LoggedSet, SetCard, Workout, WorkoutExercise } from './workout';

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
 * Stamps the workout with the time it finished, drops its set cards, adds
 * it to the end of the finished workouts, and clears the unfinished one.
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

function readCard(value: unknown): SetCard | null {
  if (!isRecord(value)) {
    return null;
  }
  const { reps, weight } = value;
  const picked = reps === null ? null : isWholeNumber(reps, 1) ? reps : undefined;
  if (picked === undefined || !isOptionalNumber(weight)) {
    return null;
  }
  return { reps: picked, weight };
}

/** An exercise as a finished workout keeps it. Other fields, such as set cards or an old `weight`, are ignored. */
function readLoggedExercise(value: unknown): LoggedExercise | null {
  if (!isRecord(value)) {
    return null;
  }
  const { exerciseId, name, plannedSets, plannedReps, plannedWeight, sets } = value;
  if (typeof exerciseId !== 'string' || typeof name !== 'string' || !isWholeNumber(plannedSets, 0)) {
    return null;
  }
  if (!isOptionalNumber(plannedReps) || !isOptionalNumber(plannedWeight)) {
    return null;
  }
  const readSets = readList(sets, readSet);
  if (readSets === null) {
    return null;
  }
  return { exerciseId, name, plannedSets, plannedReps, plannedWeight, sets: readSets };
}

/**
 * An exercise of the unfinished workout, with its set cards. One saved
 * before set cards existed has no `cards` at all: rather than losing its
 * logged sets, it gets a card for each planned set not yet logged, at the
 * planned reps and the weight it had saved for the next set.
 */
function readCurrentExercise(value: unknown): WorkoutExercise | null {
  const logged = readLoggedExercise(value);
  if (!logged || !isRecord(value)) {
    return null;
  }
  if (!('cards' in value)) {
    const oldWeight = isOptionalNumber(value.weight) ? value.weight : logged.plannedWeight;
    return { ...logged, cards: plannedCards(logged, oldWeight) };
  }
  const cards = readList(value.cards, readCard);
  return cards === null ? null : { ...logged, cards };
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
  readExercise: (entry: unknown) => E | null
): { dayNumber: number; startedAt: string; exercises: E[] } | null {
  if (!isRecord(value)) {
    return null;
  }
  const { dayNumber, startedAt, exercises } = value;
  if (!isWholeNumber(dayNumber, 1) || typeof startedAt !== 'string') {
    return null;
  }
  const readExercises = readList(exercises, readExercise);
  if (readExercises === null || readExercises.length === 0) {
    return null;
  }
  return { dayNumber, startedAt, exercises: readExercises };
}
