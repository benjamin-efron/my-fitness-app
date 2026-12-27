import { clearCalibrations, getCalibrations } from './calibrationStorage';
import { deleteEverything, isOutdated, read } from './database';
import type { Database, Row } from './database';
import { clearGym, getGym } from './gymStorage';
import { clearProgram, getProgram } from './programStorage';
import { clearFinishedWorkouts, discardCurrentWorkout, getCurrentWorkout, getFinishedWorkouts } from './workoutStorage';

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

function count(amount: number, one: string, many: string): string {
  return `${amount} ${amount === 1 ? one : many}`;
}

/**
 * Reads a kind's summary with the reader its screens use, so the summary
 * matches what the app sees. A reader that throws on something it can't
 * read gives the unreadable summary, never an error.
 */
async function summarizeWith(describe: () => Promise<string | null>): Promise<string> {
  try {
    return (await describe()) ?? UNREADABLE;
  } catch {
    return UNREADABLE;
  }
}

async function describeProgram(): Promise<string | null> {
  const program = await getProgram();
  if (!program) {
    return null;
  }
  const exercises = count(program.exercises.length, 'exercise', 'exercises');
  return program.days.length > 0 ? `${exercises} on ${count(program.days.length, 'day', 'days')}` : exercises;
}

async function describeWorkout(): Promise<string | null> {
  const workout = await getCurrentWorkout();
  return workout ? `Day ${workout.dayNumber}, not finished` : null;
}

async function describeHistory(): Promise<string | null> {
  const workouts = await getFinishedWorkouts();
  return workouts.length > 0 ? count(workouts.length, 'finished workout', 'finished workouts') : null;
}

async function describeGym(): Promise<string | null> {
  const gym = await getGym();
  if (!gym) {
    return null;
  }
  return gym.equipment.length === 0
    ? 'Bodyweight only'
    : count(gym.equipment.length, 'kind of equipment', 'kinds of equipment');
}

/** Each calibration is separate, so some can be readable and others not. */
async function describeCalibrations(rows: Row[]): Promise<string | null> {
  const ids = rows.map((row) => row.exercise_id).filter((id) => typeof id === 'string');
  const readable = (await getCalibrations(ids)).size;
  if (readable === 0) {
    return null;
  }
  const calibrated = count(readable, 'exercise calibrated', 'exercises calibrated');
  const unreadable = rows.length - readable;
  return unreadable > 0 ? `${calibrated}, ${unreadable} can't be read` : calibrated;
}

async function countRows(db: Database, from: string): Promise<number> {
  const [{ amount }] = await db.getAllAsync<{ amount: number }>(`SELECT COUNT(*) AS amount FROM ${from}`);
  return amount;
}

/** How many unfinished and finished workouts are saved, whether or not they can be read. */
async function countWorkouts(db: Database) {
  try {
    return {
      currentWorkout: await countRows(db, 'workout WHERE finished_at IS NULL'),
      workouts: await countRows(db, 'workout WHERE finished_at IS NOT NULL'),
    };
  } catch (error) {
    if (!isOutdated(error)) {
      throw error;
    }
    // A table from before there was a `finished_at` can't say which kind its rows are, so they count as both.
    const either = await countRows(db, 'workout');
    return { currentWorkout: either, workouts: either };
  }
}

/**
 * What each kind has saved: `null` when it has no rows at all, otherwise a
 * few words on what the app reads from it, or that it can't be read. Rows
 * that can't be read still count as saved, since that's the kind of leftover a
 * debug tool is for. Throws only when storage can't be read at all.
 */
export async function summarizeSavedData(): Promise<DataSummary> {
  const saved = await read(async (db) => ({
    ...(await countWorkouts(db)),
    calibrations: await db.getAllAsync<Row>('SELECT * FROM calibration'),
    program: await countRows(db, 'program'),
    gym: await countRows(db, 'gym'),
  }));

  return {
    currentWorkout: saved.currentWorkout > 0 ? await summarizeWith(describeWorkout) : null,
    workouts: saved.workouts > 0 ? await summarizeWith(describeHistory) : null,
    calibration:
      saved.calibrations.length > 0 ? await summarizeWith(() => describeCalibrations(saved.calibrations)) : null,
    program: saved.program > 0 ? await summarizeWith(describeProgram) : null,
    gym: saved.gym > 0 ? await summarizeWith(describeGym) : null,
  };
}

/** Removes one kind's saved data and nothing else. */
export function clearSavedData(kind: DataKind): Promise<void> {
  switch (kind) {
    case 'currentWorkout':
      return discardCurrentWorkout();
    case 'workouts':
      return clearFinishedWorkouts();
    case 'calibration':
      return clearCalibrations();
    case 'program':
      return clearProgram();
    case 'gym':
      return clearGym();
  }
}

/** Removes everything saved, including what no kind covers and what can't be read. */
export function clearAllData(): Promise<void> {
  return deleteEverything();
}
