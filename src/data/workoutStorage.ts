import type { SQLiteDatabase } from 'expo-sqlite';

import { withDatabase } from './database';
import { toFinishedWorkout } from './workout';
import type { FinishedWorkout, LoggedExercise, LoggedSet, Workout, WorkoutExercise, WorkoutSet } from './workout';

/**
 * The unfinished workout and the finished ones share the `workout`,
 * `workout_exercise` and `workout_set` tables. `finished_at` is null until
 * a workout is finished. Every read and write goes through the database's
 * queue, since the workout screen saves after every tap without waiting,
 * and a slow save could otherwise land after the finish or discard that
 * followed it and bring the workout back.
 */

/** Saves the unfinished workout, replacing any before it. */
export function saveCurrentWorkout(workout: Workout): Promise<void> {
  return withDatabase((db) =>
    db.withTransactionAsync(async () => {
      const current = await db.getFirstAsync<{ id: number }>('SELECT id FROM workout WHERE finished_at IS NULL ORDER BY id');
      const id = current?.id ?? (await nextWorkoutId(db));
      await db.runAsync('DELETE FROM workout WHERE finished_at IS NULL');
      await writeWorkout(db, id, workout, null);
    })
  );
}

/** The unfinished workout, or `null` when there is none, or what's saved doesn't fit or can't be read. */
export function getCurrentWorkout(): Promise<Workout | null> {
  return withDatabase(async (db) => {
    try {
      return await readSavedCurrentWorkout(db);
    } catch {
      return null;
    }
  });
}

/** Throws the unfinished workout away without saving it. */
export function discardCurrentWorkout(): Promise<void> {
  return withDatabase((db) => deleteCurrentWorkout(db));
}

/** Deletes the unfinished workout. The cascade takes its exercises and sets. */
export async function deleteCurrentWorkout(db: SQLiteDatabase): Promise<void> {
  await db.runAsync('DELETE FROM workout WHERE finished_at IS NULL');
}

/** Finished workouts, oldest first. Ones that don't fit are left out, and none can be read from tables of an older shape. */
export function getFinishedWorkouts(): Promise<FinishedWorkout[]> {
  return withDatabase(async (db) => {
    try {
      return await readSavedFinishedWorkouts(db);
    } catch {
      return [];
    }
  });
}

/** Removes every finished workout. The unfinished one, if any, stays. */
export function clearFinishedWorkouts(): Promise<void> {
  return withDatabase((db) => deleteFinishedWorkouts(db));
}

/** Deletes every finished workout. The cascade takes their exercises and sets. */
export async function deleteFinishedWorkouts(db: SQLiteDatabase): Promise<void> {
  await db.runAsync('DELETE FROM workout WHERE finished_at IS NOT NULL');
}

/**
 * Whether all three workout tables have the columns this version reads and
 * writes. A table an older version made with other columns fails this even
 * when deleting rows from `workout` still works, since nothing refers back
 * to `workout` from it.
 */
export async function workoutTablesFit(db: SQLiteDatabase): Promise<boolean> {
  try {
    await db.getAllAsync('SELECT id, day_number, started_at, finished_at FROM workout LIMIT 0');
    await db.getAllAsync(
      `SELECT workout_id, position, exercise_id, name, planned_sets, planned_reps, planned_weight
        FROM workout_exercise LIMIT 0`
    );
    await db.getAllAsync('SELECT workout_id, exercise_position, position, reps, weight, done FROM workout_set LIMIT 0');
    return true;
  } catch {
    return false;
  }
}

/**
 * Stamps the workout with the time it finished, keeps only its logged sets,
 * adds it to the end of the finished workouts, and clears the unfinished one.
 * Returns what was saved.
 */
export function finishWorkout(workout: Workout): Promise<FinishedWorkout> {
  return withDatabase(async (db) => {
    const finished = toFinishedWorkout(workout, new Date().toISOString());
    await db.withTransactionAsync(async () => {
      await db.runAsync('DELETE FROM workout WHERE finished_at IS NULL');
      await writeFinishedWorkout(db, finished);
    });
    return finished;
  });
}

/**
 * The id after the highest saved, so finished workouts read in id order are
 * in the order they were finished. The app picks it, inside the queue, rather
 * than relying on SQLite's rowid, which Postgres doesn't have.
 */
async function nextWorkoutId(db: SQLiteDatabase): Promise<number> {
  const row = await db.getFirstAsync<{ highest: number | null }>('SELECT MAX(id) AS highest FROM workout');
  return (row?.highest ?? 0) + 1;
}

/** Adds a finished workout after the others, exactly as given, time included. Its sets are saved as done. */
export async function writeFinishedWorkout(db: SQLiteDatabase, workout: FinishedWorkout): Promise<void> {
  const exercises = workout.exercises.map((exercise) => ({
    ...exercise,
    sets: exercise.sets.map((set) => ({ ...set, done: true })),
  }));
  await writeWorkout(db, await nextWorkoutId(db), { ...workout, exercises }, workout.finishedAt);
}

/** Replaces the unfinished workout with exactly `workout`. Run it inside a transaction. */
export async function writeCurrentWorkout(db: SQLiteDatabase, workout: Workout): Promise<void> {
  await deleteCurrentWorkout(db);
  await writeWorkout(db, await nextWorkoutId(db), workout, null);
}

async function writeWorkout(db: SQLiteDatabase, id: number, workout: Workout, finishedAt: string | null): Promise<void> {
  await db.runAsync('INSERT INTO workout (id, day_number, started_at, finished_at) VALUES (?, ?, ?, ?)', [
    id,
    workout.dayNumber,
    workout.startedAt,
    finishedAt,
  ]);
  for (const [position, exercise] of workout.exercises.entries()) {
    await db.runAsync(
      `INSERT INTO workout_exercise (workout_id, position, exercise_id, name, planned_sets, planned_reps, planned_weight)
        VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [id, position, exercise.exerciseId, exercise.name, exercise.plannedSets, exercise.plannedReps, exercise.plannedWeight]
    );
    for (const [setPosition, set] of exercise.sets.entries()) {
      // SQLite keeps a boolean as 1 or 0.
      await db.runAsync(
        'INSERT INTO workout_set (workout_id, exercise_position, position, reps, weight, done) VALUES (?, ?, ?, ?, ?, ?)',
        [id, position, setPosition, set.reps, set.weight, set.done ? 1 : 0]
      );
    }
  }
}

type WorkoutRow = { id: number; day_number: unknown; started_at: unknown; finished_at: unknown };
type ExerciseRow = {
  workout_id: number;
  position: number;
  exercise_id: unknown;
  name: unknown;
  planned_sets: unknown;
  planned_reps: unknown;
  planned_weight: unknown;
};
type SetRow = { workout_id: number; exercise_position: number; reps: unknown; weight: unknown; done: unknown };

/**
 * The saved workouts of one kind, unchecked, as the objects the readers
 * below check, oldest first. Throws when the tables can't be queried.
 */
async function savedWorkouts(db: SQLiteDatabase, finished: boolean): Promise<Record<string, unknown>[]> {
  const which = finished ? 'w.finished_at IS NOT NULL' : 'w.finished_at IS NULL';
  const workouts = await db.getAllAsync<WorkoutRow>(`SELECT * FROM workout w WHERE ${which} ORDER BY w.id`);
  const exercises = await db.getAllAsync<ExerciseRow>(
    `SELECT e.* FROM workout_exercise e JOIN workout w ON w.id = e.workout_id WHERE ${which} ORDER BY e.workout_id, e.position`
  );
  const sets = await db.getAllAsync<SetRow>(
    `SELECT s.* FROM workout_set s JOIN workout w ON w.id = s.workout_id WHERE ${which}
      ORDER BY s.workout_id, s.exercise_position, s.position`
  );
  return workouts.map((workout) => ({
    dayNumber: workout.day_number,
    startedAt: workout.started_at,
    finishedAt: workout.finished_at,
    exercises: exercises
      .filter((exercise) => exercise.workout_id === workout.id)
      .map((exercise) => ({
        exerciseId: exercise.exercise_id,
        name: exercise.name,
        plannedSets: exercise.planned_sets,
        plannedReps: exercise.planned_reps,
        plannedWeight: exercise.planned_weight,
        sets: sets
          .filter((set) => set.workout_id === workout.id && set.exercise_position === exercise.position)
          .map((set) => ({
            reps: set.reps,
            weight: set.weight,
            // Anything but 1 or 0 is left as it is, so the check rejects it.
            done: set.done === 1 ? true : set.done === 0 ? false : set.done,
          })),
      })),
  }));
}

/** The unfinished workout as `getCurrentWorkout` reads it. Throws when the tables can't be queried. */
export async function readSavedCurrentWorkout(db: SQLiteDatabase): Promise<Workout | null> {
  const [current] = await savedWorkouts(db, false);
  return current === undefined ? null : readCurrentWorkout(current);
}

/** The finished workouts as `getFinishedWorkouts` reads them. Throws when the tables can't be queried. */
export async function readSavedFinishedWorkouts(db: SQLiteDatabase): Promise<FinishedWorkout[]> {
  return (await savedWorkouts(db, true)).flatMap((entry): FinishedWorkout[] => {
    const workout = readWorkout(entry, readLoggedExercise);
    return workout && typeof entry.finishedAt === 'string' ? [{ ...workout, finishedAt: entry.finishedAt }] : [];
  });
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
