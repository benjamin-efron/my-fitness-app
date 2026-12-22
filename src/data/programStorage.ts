import type { SQLiteDatabase } from 'expo-sqlite';

import { withDatabase } from './database';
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
 * Saves the single active program in the program tables, stamping
 * `updatedAt` with the current time (any value on the passed-in `program`
 * is ignored). A second save replaces the first outright, days and warmups
 * included — there's no program history and no collection of named
 * programs, matching `saveCalibration`'s convention in
 * `src/data/calibrationStorage.ts`.
 *
 * It's cleaned the way `getProgram` cleans what it reads before it's
 * written, so a program the app could save before the tables had keys
 * (a repeated exercise, an eighth day, a day entry that doesn't fit) is
 * saved cleaned rather than refused.
 */
export function saveProgram(program: Program): Promise<void> {
  const toStore: Program = {
    ...program,
    updatedAt: new Date().toISOString(),
  };
  return withDatabase((db) => db.withTransactionAsync(() => writeProgram(db, toStore)));
}

/**
 * Replaces the saved program with `program`, cleaned but with its time as
 * given. Run it inside a transaction.
 */
export async function writeProgram(db: SQLiteDatabase, program: Program): Promise<void> {
  const cleaned = cleanProgram(program);
  // The cascade takes the old exercises, days and warmups with it.
  await db.runAsync('DELETE FROM program');
  await db.runAsync('INSERT INTO program (id, updated_at) VALUES (?, ?)', [1, cleaned.updatedAt]);
  for (const [position, target] of cleaned.exercises.entries()) {
    await db.runAsync(
      `INSERT INTO program_exercise (program_id, exercise_id, position, weekly_sets, reps, weight, rest_seconds)
        VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [1, target.exerciseId, position, target.weeklySets, target.reps, target.weight, target.restSeconds]
    );
  }
  for (const [index, day] of cleaned.days.entries()) {
    const dayNumber = index + 1;
    await db.runAsync('INSERT INTO program_day (program_id, day_number) VALUES (?, ?)', [1, dayNumber]);
    for (const [position, entry] of day.exercises.entries()) {
      await db.runAsync(
        'INSERT INTO program_day_exercise (program_id, day_number, exercise_id, position, sets) VALUES (?, ?, ?, ?, ?)',
        [1, dayNumber, entry.exerciseId, position, entry.sets]
      );
    }
  }
  for (const [position, exerciseId] of cleaned.warmupExerciseIds.entries()) {
    await db.runAsync('INSERT INTO program_warmup (program_id, position, exercise_id) VALUES (?, ?, ?)', [1, position, exerciseId]);
  }
}

/**
 * Returns the stored program, or `null` if none has been saved yet. It
 * throws if the program can't be read at all, such as from tables of an
 * older shape, so a program that's still there isn't mistaken for none and
 * replaced.
 *
 * A program holds at most one entry per exercise, and the tables' keys
 * keep it that way. Days past the seventh are dropped, and so are day
 * entries that don't fit (not a whole number of sets above 0, an exercise
 * that isn't in the weekly targets, or the same exercise twice on one day)
 * rather than crashing a screen.
 */
export function getProgram(): Promise<Program | null> {
  return withDatabase(readSavedProgram);
}

/** The saved program as `getProgram` reads it. Throws when its tables can't be queried. */
export async function readSavedProgram(db: SQLiteDatabase): Promise<Program | null> {
  const row = await db.getFirstAsync<{ updated_at: string }>('SELECT updated_at FROM program WHERE id = 1');
  if (row === null) {
    return null;
  }
  const exercises = await db.getAllAsync<{
    exercise_id: string;
    weekly_sets: number;
    reps: number | null;
    weight: number | null;
    rest_seconds: number;
  }>('SELECT * FROM program_exercise WHERE program_id = 1 ORDER BY position');
  const days = await db.getAllAsync<{ day_number: number }>(
    'SELECT day_number FROM program_day WHERE program_id = 1 ORDER BY day_number'
  );
  const entries = await db.getAllAsync<{ day_number: number; exercise_id: string; sets: number }>(
    'SELECT day_number, exercise_id, sets FROM program_day_exercise WHERE program_id = 1 ORDER BY day_number, position'
  );
  const warmups = await db.getAllAsync<{ exercise_id: string }>(
    'SELECT exercise_id FROM program_warmup WHERE program_id = 1 ORDER BY position'
  );
  return cleanProgram({
    exercises: exercises.map((target) => ({
      exerciseId: target.exercise_id,
      weeklySets: target.weekly_sets,
      reps: target.reps,
      weight: target.weight,
      restSeconds: target.rest_seconds,
    })),
    days: days.map((day) => ({
      exercises: entries
        .filter((entry) => entry.day_number === day.day_number)
        .map((entry) => ({ exerciseId: entry.exercise_id, sets: entry.sets })),
    })),
    warmupExerciseIds: warmups.map((warmup) => warmup.exercise_id),
    updatedAt: row.updated_at,
  });
}

/** The program with repeated exercises, days past the seventh and day entries that don't fit dropped. */
function cleanProgram(program: Program): Program {
  const exercises = withoutDuplicateExercises(program.exercises);
  return {
    ...program,
    exercises,
    days: cleanDays(program.days, exercises),
    warmupExerciseIds: Array.isArray(program.warmupExerciseIds) ? program.warmupExerciseIds : [],
  };
}

function cleanDays(days: unknown, exercises: ProgramExerciseTarget[]): ProgramDay[] {
  if (!Array.isArray(days)) {
    return [];
  }
  const known = new Set(exercises.map((target) => target.exerciseId));
  return days.slice(0, MAX_DAYS).map((day) => {
    const entries: unknown = day && typeof day === 'object' ? (day as ProgramDay).exercises : undefined;
    if (!Array.isArray(entries)) {
      return { exercises: [] };
    }
    const seen = new Set<string>();
    const cleaned: ProgramDayExercise[] = [];
    for (const entry of entries) {
      const { exerciseId, sets } = (entry ?? {}) as Partial<ProgramDayExercise>;
      if (typeof exerciseId !== 'string' || !known.has(exerciseId) || seen.has(exerciseId)) {
        continue;
      }
      if (typeof sets !== 'number' || !Number.isInteger(sets) || sets <= 0) {
        continue;
      }
      seen.add(exerciseId);
      cleaned.push({ exerciseId, sets });
    }
    return { exercises: cleaned };
  });
}

function withoutDuplicateExercises(exercises: ProgramExerciseTarget[]): ProgramExerciseTarget[] {
  if (!Array.isArray(exercises)) {
    return [];
  }
  const seen = new Set<string>();
  return exercises.filter((target) => {
    if (seen.has(target.exerciseId)) {
      return false;
    }
    seen.add(target.exerciseId);
    return true;
  });
}
