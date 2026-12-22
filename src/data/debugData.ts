import type { SQLiteDatabase } from 'expo-sqlite';

import { readCalibration, readCalibrationRows } from './calibrationStorage';
import { dropEveryTable, recreateTables, withDatabase } from './database';
import { readSavedGym } from './gymStorage';
import { readSavedProgram } from './programStorage';
import {
  deleteCurrentWorkout,
  deleteFinishedWorkouts,
  readSavedCurrentWorkout,
  readSavedFinishedWorkouts,
  workoutTablesFit,
} from './workoutStorage';

/** One kind of saved data the debug screen can clear on its own. */
export type DataKind = 'currentWorkout' | 'workouts' | 'calibration' | 'program' | 'gym';

export type DataKindInfo = {
  kind: DataKind;
  /** The row's name on the debug screen. */
  label: string;
  /** What clearing it removes, as it reads after "Clear" and "Cleared". */
  what: string;
};

/** Every kind, in the order the debug screen lists them: home screen order. */
export const DATA_KINDS: readonly DataKindInfo[] = [
  { kind: 'currentWorkout', label: 'Unfinished workout', what: 'the unfinished workout' },
  { kind: 'workouts', label: 'Workout history', what: 'every finished workout' },
  { kind: 'calibration', label: 'Calibration', what: 'every calibration' },
  { kind: 'program', label: 'Program', what: 'the program, with its days and warmups' },
  { kind: 'gym', label: 'My Gym', what: 'the saved gym' },
];

/** Per kind, what's saved in a few words, or `null` when nothing is. */
export type DataSummary = Record<DataKind, string | null>;

const UNREADABLE = "Saved, but can't be read";

// Each kind's tables, children before parents. The two workout kinds share theirs.
const WORKOUT_TABLES = ['workout', 'workout_exercise', 'workout_set'];
const TABLES: Record<DataKind, string[]> = {
  currentWorkout: WORKOUT_TABLES,
  workouts: WORKOUT_TABLES,
  calibration: ['calibration'],
  program: ['program', 'program_exercise', 'program_day', 'program_day_exercise', 'program_warmup'],
  gym: ['gym', 'gym_equipment'],
};

function count(amount: number, one: string, many: string): string {
  return `${amount} ${amount === 1 ? one : many}`;
}

/** How many rows a query counts, or 0 when it can't be run, such as on a table that doesn't exist. */
async function countRows(db: SQLiteDatabase, source: string): Promise<number> {
  try {
    return (await db.getFirstAsync<{ count: number }>(source))?.count ?? 0;
  } catch {
    return 0;
  }
}

/**
 * Whether each kind has anything saved: whether its main table has rows,
 * which works on a table of any shape. For the two workout kinds it's rows
 * with and without `finished_at`. When that column can't be queried, both
 * count as saved if the table has any rows, and both read as unreadable.
 */
async function savedKinds(db: SQLiteDatabase): Promise<Record<DataKind, boolean>> {
  const has = async (table: string) => (await countRows(db, `SELECT COUNT(*) AS count FROM ${table}`)) > 0;
  let currentWorkout: boolean;
  let workouts: boolean;
  try {
    const row = await db.getFirstAsync<{ unfinished: number | null; finished: number | null }>(
      `SELECT SUM(CASE WHEN finished_at IS NULL THEN 1 ELSE 0 END) AS unfinished,
        SUM(CASE WHEN finished_at IS NULL THEN 0 ELSE 1 END) AS finished FROM workout`
    );
    currentWorkout = (row?.unfinished ?? 0) > 0;
    workouts = (row?.finished ?? 0) > 0;
  } catch {
    currentWorkout = workouts = await has('workout');
  }
  return {
    currentWorkout,
    workouts,
    calibration: await has('calibration'),
    program: await has('program'),
    gym: await has('gym'),
  };
}

/**
 * Reads a kind's summary with the reader its screens use, so the summary
 * matches what the app sees. A reader that throws on something it can't
 * read, such as a table of an older shape, gives the unreadable summary,
 * never an error.
 */
async function summarizeWith(read: () => Promise<string | null>): Promise<string> {
  try {
    return (await read()) ?? UNREADABLE;
  } catch {
    return UNREADABLE;
  }
}

async function describeProgram(db: SQLiteDatabase): Promise<string | null> {
  const program = await readSavedProgram(db);
  if (!program) {
    return null;
  }
  const exercises = count(program.exercises.length, 'exercise', 'exercises');
  return program.days.length > 0 ? `${exercises} on ${count(program.days.length, 'day', 'days')}` : exercises;
}

async function describeWorkout(db: SQLiteDatabase): Promise<string | null> {
  const workout = await readSavedCurrentWorkout(db);
  return workout ? `Day ${workout.dayNumber}, not finished` : null;
}

async function describeHistory(db: SQLiteDatabase): Promise<string | null> {
  const workouts = await readSavedFinishedWorkouts(db);
  return workouts.length > 0 ? count(workouts.length, 'finished workout', 'finished workouts') : null;
}

async function describeGym(db: SQLiteDatabase): Promise<string | null> {
  const gym = await readSavedGym(db);
  if (!gym) {
    return null;
  }
  return gym.equipment.length === 0
    ? 'Bodyweight only'
    : count(gym.equipment.length, 'kind of equipment', 'kinds of equipment');
}

/** Calibration saves one row per exercise, so some can be readable and others not. */
async function describeCalibrations(db: SQLiteDatabase): Promise<string | null> {
  const rows = await readCalibrationRows(db);
  const readable = rows.filter((row) => readCalibration(row) !== null).length;
  if (readable === 0) {
    return null;
  }
  const calibrated = count(readable, 'exercise calibrated', 'exercises calibrated');
  const unreadable = rows.length - readable;
  return unreadable > 0 ? `${calibrated}, ${unreadable} can't be read` : calibrated;
}

/**
 * What each kind has saved: `null` when its main table has no rows,
 * otherwise a few words on what the app reads from it, or that it can't be
 * read. Rows that exist but can't be read still count as saved, since
 * that's the kind of leftover a debug tool is for. Never throws for
 * anything a table holds.
 */
export function summarizeSavedData(): Promise<DataSummary> {
  return withDatabase(async (db) => {
    const saved = await savedKinds(db);
    const describe = (kind: DataKind, read: (db: SQLiteDatabase) => Promise<string | null>) =>
      saved[kind] ? summarizeWith(() => read(db)) : Promise.resolve(null);
    return {
      currentWorkout: await describe('currentWorkout', describeWorkout),
      workouts: await describe('workouts', describeHistory),
      calibration: await describe('calibration', describeCalibrations),
      program: await describe('program', describeProgram),
      gym: await describe('gym', describeGym),
    };
  });
}

/**
 * Removes one kind's saved data and nothing else. Most kinds drop their
 * tables and create them again, so a table of an older shape is replaced.
 * The two workout kinds share tables, so each deletes only its own rows,
 * unless any of the three is of an older shape, when all three are replaced,
 * which clears both: that only happens to workouts that couldn't be read
 * anyway. It goes through the database's queue, so a slow save can't land
 * after the clear.
 */
export function clearSavedData(kind: DataKind): Promise<void> {
  return withDatabase(async (db) => {
    if (kind === 'currentWorkout' || kind === 'workouts') {
      if (await workoutTablesFit(db)) {
        try {
          await (kind === 'currentWorkout' ? deleteCurrentWorkout(db) : deleteFinishedWorkouts(db));
          return;
        } catch {
          // Can't delete from them after all: replaced below like an older shape.
        }
      }
      await recreateTables(db, WORKOUT_TABLES);
      return;
    }
    await recreateTables(db, TABLES[kind]);
  });
}

/** Removes everything saved, including tables no kind covers, such as ones from older builds. */
export function clearAllData(): Promise<void> {
  return withDatabase(dropEveryTable);
}
