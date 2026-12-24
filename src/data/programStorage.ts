import { insertRows, isNumber, isOptionalNumber, isOutdated, read, write } from './database';
import type { Database, Row } from './database';
import { MAX_DAYS } from './dayPlan';

export type ProgramExerciseTarget = {
  exerciseId: string;
  weeklySets: number; // total target sets/week, the weekly target
  reps: number | null; // pre-filled from calibration if calibrated, else null until filled in
  weight: number | null; // lbs, pre-filled from calibration if calibrated, else null
  restSeconds: number; // pre-filled to 90, user-editable
};

/** One exercise's share of its weekly sets on one day. */
export type ProgramDayExercise = {
  exerciseId: string;
  sets: number; // more than 0; an exercise not on a day has no entry
};

/** One of the program's days: "Day 1", "Day 2" and so on, by position. Not a day of the week. */
export type ProgramDay = {
  exercises: ProgramDayExercise[]; // in the order placed, one entry per exercise
};

export type Program = {
  exercises: ProgramExerciseTarget[]; // one entry per exercise in the program
  days: ProgramDay[]; // in order; empty until the program is first split into days
  warmupExerciseIds: string[]; // ids into the warmup exercise list
  updatedAt: string; // ISO 8601, set on every save
};

/**
 * Saves the one active program, stamping `updatedAt` with the current time
 * (any value on the passed-in `program` is ignored). A second save replaces
 * the first outright: there's no program history and no collection of named
 * programs.
 */
export function saveProgram(program: Program): Promise<void> {
  const stamped = { ...program, updatedAt: new Date().toISOString() };
  return write((db) => writeProgram(db, stamped));
}

/** Replaces the program with this one, just as it is. */
export async function writeProgram(db: Database, program: Program): Promise<void> {
  await deleteProgram(db);
  await insertRows(db, 'program', ['id', 'updated_at'], [{ id: 1, updated_at: program.updatedAt }]);
  await insertRows(
    db,
    'program_exercise',
    ['exercise_id', 'position', 'weekly_sets', 'reps', 'weight', 'rest_seconds'],
    program.exercises.map((target, position) => ({
      exercise_id: target.exerciseId,
      position,
      weekly_sets: target.weeklySets,
      reps: target.reps,
      weight: target.weight,
      rest_seconds: target.restSeconds,
    }))
  );
  await insertRows(
    db,
    'program_day',
    ['day_number'],
    program.days.map((_, index) => ({ day_number: index + 1 }))
  );
  await insertRows(
    db,
    'program_day_exercise',
    ['day_number', 'exercise_id', 'position', 'sets'],
    program.days.flatMap((day, index) =>
      day.exercises.map(({ exerciseId, sets }, position) => ({
        day_number: index + 1,
        exercise_id: exerciseId,
        position,
        sets,
      }))
    )
  );
  await insertRows(
    db,
    'program_warmup',
    ['exercise_id', 'position'],
    program.warmupExerciseIds.map((exerciseId, position) => ({ exercise_id: exerciseId, position }))
  );
}

/** Removes the program, with its days and warmups. */
export function clearProgram(): Promise<void> {
  return write(deleteProgram);
}

async function deleteProgram(db: Database): Promise<void> {
  // Rows that refer to others go before the ones they refer to.
  for (const table of ['program_day_exercise', 'program_day', 'program_exercise', 'program_warmup', 'program']) {
    await db.runAsync(`DELETE FROM ${table}`);
  }
}

/**
 * Returns the saved program, or `null` if none has been saved yet, or what's
 * saved is damaged or from an older version. It throws if storage can't be
 * read at all, so a program that's still there isn't mistaken for none and
 * replaced.
 *
 * Days past the seventh are dropped, and so are day entries that don't fit
 * (not a whole number of sets above 0, or an exercise that isn't in the weekly
 * targets), rather than losing the program over them.
 */
export async function getProgram(): Promise<Program | null> {
  try {
    return await read(readProgram);
  } catch (error) {
    if (isOutdated(error)) {
      return null;
    }
    throw error;
  }
}

async function readProgram(db: Database): Promise<Program | null> {
  const [program] = await db.getAllAsync<Row>('SELECT * FROM program');
  const targets = await db.getAllAsync<Row>('SELECT * FROM program_exercise ORDER BY position');
  const days = await db.getAllAsync<Row>('SELECT * FROM program_day ORDER BY day_number');
  // Names its columns, so a table from an older version fails here. With `*`, a
  // missing `sets` would look like damaged entries, and every day would be empty.
  const dayExercises = await db.getAllAsync<Row>(
    'SELECT day_number, exercise_id, sets FROM program_day_exercise ORDER BY day_number, position'
  );
  const warmups = await db.getAllAsync<Row>('SELECT * FROM program_warmup ORDER BY position');

  const exercises = targets.map(readTarget).filter((target) => target !== null);
  const warmupExerciseIds = warmups.map((row) => row.exercise_id).filter((id) => typeof id === 'string');
  if (
    typeof program?.updated_at !== 'string' ||
    exercises.length < targets.length ||
    warmupExerciseIds.length < warmups.length
  ) {
    return null;
  }
  return { exercises, days: cleanDays(days, dayExercises, exercises), warmupExerciseIds, updatedAt: program.updated_at };
}

function readTarget(row: Row): ProgramExerciseTarget | null {
  const { exercise_id: exerciseId, weekly_sets: weeklySets, reps, weight, rest_seconds: restSeconds } = row;
  if (
    typeof exerciseId !== 'string' ||
    !isNumber(weeklySets) ||
    !isOptionalNumber(reps) ||
    !isOptionalNumber(weight) ||
    !isNumber(restSeconds)
  ) {
    return null;
  }
  return { exerciseId, weeklySets, reps, weight, restSeconds };
}

function cleanDays(days: Row[], dayExercises: Row[], exercises: ProgramExerciseTarget[]): ProgramDay[] {
  const known = new Set(exercises.map((target) => target.exerciseId));
  return days.slice(0, MAX_DAYS).map((day) => ({
    exercises: dayExercises.flatMap((row): ProgramDayExercise[] => {
      const { day_number: dayNumber, exercise_id: exerciseId, sets } = row;
      if (dayNumber !== day.day_number || typeof exerciseId !== 'string' || !known.has(exerciseId)) {
        return [];
      }
      return isNumber(sets) && Number.isInteger(sets) && sets > 0 ? [{ exerciseId, sets }] : [];
    }),
  }));
}
