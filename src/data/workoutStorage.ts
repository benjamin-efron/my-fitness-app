import { insertRows, isNumber, isOptionalNumber, isOutdated, read, write } from './database';
import type { Database, Row } from './database';
import { toFinishedWorkout } from './workout';
import type { FinishedWorkout, LoggedExercise, LoggedSet, Workout, WorkoutExercise, WorkoutSet } from './workout';

// Unfinished and finished workouts share their tables. The unfinished one is
// the one with no finish time.
const UNFINISHED = 'finished_at IS NULL';
const FINISHED = 'finished_at IS NOT NULL';

/** Saves the unfinished workout, replacing any before it. */
export function saveCurrentWorkout(workout: Workout): Promise<void> {
  return write(async (db) => {
    await deleteWorkouts(db, UNFINISHED);
    await writeWorkout(db, workout, null);
  });
}

/** The unfinished workout, or `null` when there is none or what's saved doesn't fit. Throws if storage can't be read. */
export async function getCurrentWorkout(): Promise<Workout | null> {
  const [saved] = await getWorkouts(UNFINISHED, readCurrentExercise);
  return saved?.workout ?? null;
}

/** Throws the unfinished workout away without saving it. */
export function discardCurrentWorkout(): Promise<void> {
  return write((db) => deleteWorkouts(db, UNFINISHED));
}

/** Finished workouts, oldest first. Ones that don't fit are left out. Throws if storage can't be read. */
export async function getFinishedWorkouts(): Promise<FinishedWorkout[]> {
  const saved = await getWorkouts(FINISHED, readLoggedExercise);
  return saved.flatMap(({ workout, finishedAt }) =>
    workout && typeof finishedAt === 'string' ? [{ ...workout, finishedAt }] : []
  );
}

/** Removes every finished workout. The unfinished one, if any, stays. */
export function clearFinishedWorkouts(): Promise<void> {
  return write((db) => deleteWorkouts(db, FINISHED));
}

/**
 * Stamps the workout with the time it finished, keeps only its logged sets,
 * adds it to the finished workouts, and clears the unfinished one, all at
 * once. Returns what was saved.
 */
export function finishWorkout(workout: Workout): Promise<FinishedWorkout> {
  return write(async (db) => {
    const finished = toFinishedWorkout(workout, new Date().toISOString());
    await deleteWorkouts(db, UNFINISHED);
    await writeWorkout(db, finished, finished.finishedAt);
    return finished;
  });
}

/** Adds a workout just as it is: finished at `finishedAt`, or unfinished when that's `null`. */
export async function writeWorkout(
  db: Database,
  workout: Workout | FinishedWorkout,
  finishedAt: string | null
): Promise<void> {
  // The queue makes sure nothing else picks the same id.
  const [{ id }] = await db.getAllAsync<{ id: number }>('SELECT COALESCE(MAX(id), 0) + 1 AS id FROM workout');
  await insertRows(db, 'workout', ['id', 'day_number', 'started_at', 'finished_at'], [
    { id, day_number: workout.dayNumber, started_at: workout.startedAt, finished_at: finishedAt },
  ]);
  await insertRows(
    db,
    'workout_exercise',
    ['workout_id', 'position', 'exercise_id', 'name', 'planned_sets', 'planned_reps', 'planned_weight'],
    workout.exercises.map((exercise, position) => ({
      workout_id: id,
      position,
      exercise_id: exercise.exerciseId,
      name: exercise.name,
      planned_sets: exercise.plannedSets,
      planned_reps: exercise.plannedReps,
      planned_weight: exercise.plannedWeight,
    }))
  );
  await insertRows(
    db,
    'workout_set',
    ['workout_id', 'exercise_position', 'position', 'reps', 'weight', 'done'],
    workout.exercises.flatMap(({ sets }, exercisePosition) =>
      sets.map((set: LoggedSet | WorkoutSet, position) => ({
        workout_id: id,
        exercise_position: exercisePosition,
        position,
        reps: set.reps,
        weight: set.weight,
        // A finished workout only has sets that were done.
        done: !('done' in set) || set.done ? 1 : 0,
      }))
    )
  );
}

type Which = typeof UNFINISHED | typeof FINISHED;

async function deleteWorkouts(db: Database, which: Which): Promise<void> {
  await db.runAsync(`DELETE FROM workout_set WHERE workout_id IN (SELECT id FROM workout WHERE ${which})`);
  await db.runAsync(`DELETE FROM workout_exercise WHERE workout_id IN (SELECT id FROM workout WHERE ${which})`);
  await db.runAsync(`DELETE FROM workout WHERE ${which}`);
}

/**
 * Unfinished or finished workouts, oldest first, with each exercise read by
 * `readExercise`. `workout` is `null` for one that doesn't fit, and there are
 * none when a table is from an older version.
 */
async function getWorkouts<E>(which: Which, readExercise: (row: Row, sets: Row[]) => E | null) {
  try {
    return await read(async (db) => {
      const inWorkouts = `workout_id IN (SELECT id FROM workout WHERE ${which})`;
      const workouts = await db.getAllAsync<Row>(`SELECT * FROM workout WHERE ${which} ORDER BY finished_at, id`);
      const exercises = await db.getAllAsync<Row>(
        `SELECT * FROM workout_exercise WHERE ${inWorkouts} ORDER BY workout_id, position`
      );
      const sets = await db.getAllAsync<Row>(
        `SELECT * FROM workout_set WHERE ${inWorkouts} ORDER BY workout_id, exercise_position, position`
      );
      const exercisesOf = groupBy(exercises, (row) => `${row.workout_id}`);
      const setsOf = groupBy(sets, (row) => `${row.workout_id} ${row.exercise_position}`);
      return workouts.map((row) => ({
        workout: readWorkout(
          row,
          (exercisesOf.get(`${row.id}`) ?? []).map((exercise) =>
            readExercise(exercise, setsOf.get(`${row.id} ${exercise.position}`) ?? [])
          )
        ),
        finishedAt: row.finished_at,
      }));
    });
  } catch (error) {
    if (isOutdated(error)) {
      return [];
    }
    throw error;
  }
}

function groupBy(rows: Row[], keyOf: (row: Row) => string): Map<string, Row[]> {
  const groups = new Map<string, Row[]>();
  for (const row of rows) {
    const key = keyOf(row);
    const group = groups.get(key);
    if (group) {
      group.push(row);
    } else {
      groups.set(key, [row]);
    }
  }
  return groups;
}

function isWholeNumber(value: unknown, minimum: number): value is number {
  return isNumber(value) && Number.isInteger(value) && value >= minimum;
}

/** Every entry, or `null` when any of them didn't fit. */
function allOrNone<T>(entries: (T | null)[]): T[] | null {
  const fitting = entries.filter((entry) => entry !== null);
  return fitting.length === entries.length ? fitting : null;
}

/**
 * Checks a saved workout has what the app expects. Anything that doesn't fit,
 * including a workout with no exercises, reads as `null`, so a broken save
 * starts fresh rather than crashing a screen.
 */
function readWorkout<E>(row: Row, entries: (E | null)[]): { dayNumber: number; startedAt: string; exercises: E[] } | null {
  const { day_number: dayNumber, started_at: startedAt } = row;
  const exercises = allOrNone(entries);
  if (!isWholeNumber(dayNumber, 1) || typeof startedAt !== 'string' || exercises === null || exercises.length === 0) {
    return null;
  }
  return { dayNumber, startedAt, exercises };
}

/** An exercise's plan, as copied when the workout started. */
function readPlan(row: Row) {
  const { exercise_id: exerciseId, name, planned_sets: plannedSets } = row;
  const { planned_reps: plannedReps, planned_weight: plannedWeight } = row;
  if (
    typeof exerciseId !== 'string' ||
    typeof name !== 'string' ||
    !isWholeNumber(plannedSets, 0) ||
    !isOptionalNumber(plannedReps) ||
    !isOptionalNumber(plannedWeight)
  ) {
    return null;
  }
  return { exerciseId, name, plannedSets, plannedReps, plannedWeight };
}

/** An exercise of the unfinished workout. It always has at least its planned sets. */
function readCurrentExercise(row: Row, setRows: Row[]): WorkoutExercise | null {
  const plan = readPlan(row);
  const sets = allOrNone(setRows.map(readSet));
  return plan && sets && sets.length >= plan.plannedSets ? { ...plan, sets } : null;
}

/** An exercise of a finished workout, which has only the sets that were done, so there may be none. */
function readLoggedExercise(row: Row, setRows: Row[]): LoggedExercise | null {
  const plan = readPlan(row);
  const sets = allOrNone(setRows.map(readLoggedSet));
  return plan && sets ? { ...plan, sets } : null;
}

function readSet({ reps, weight, done }: Row): WorkoutSet | null {
  // Reps can only be left to pick later while the set is still to do.
  const repsFit = isWholeNumber(reps, 1) || (reps === null && done === 0);
  if (!repsFit || !isOptionalNumber(weight) || (done !== 0 && done !== 1)) {
    return null;
  }
  return { reps, weight, done: done === 1 };
}

function readLoggedSet(row: Row): LoggedSet | null {
  const set = readSet(row);
  return set?.done && set.reps !== null ? { reps: set.reps, weight: set.weight } : null;
}
