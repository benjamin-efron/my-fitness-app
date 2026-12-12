import AsyncStorage from '@react-native-async-storage/async-storage';

import { getGym } from './gymStorage';
import { getProgram } from './programStorage';
import { clearWeek, getWeek } from './weekStorage';
import { clearFinishedWorkouts, discardCurrentWorkout, getCurrentWorkout, getFinishedWorkouts } from './workoutStorage';

/** One kind of saved data the debug screen can clear on its own. */
export type DataKind = 'currentWorkout' | 'workouts' | 'week' | 'calibration' | 'program' | 'gym';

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
  { kind: 'week', label: 'This week', what: "this week's light or big week" },
  { kind: 'calibration', label: 'Calibration', what: 'every calibration' },
  { kind: 'program', label: 'Program', what: 'the program, with its Day Plan and warmups' },
  { kind: 'gym', label: 'My Gym', what: 'the saved gym' },
];

/** Per kind, what's saved in a few words, or `null` when nothing is. */
export type DataSummary = Record<DataKind, string | null>;

const UNREADABLE = "Saved, but can't be read";

// The keys each storage module uses. Calibration saves one key per exercise.
const SINGLE_KEYS: Record<Exclude<DataKind, 'calibration'>, string> = {
  currentWorkout: 'currentWorkout',
  workouts: 'workouts',
  week: 'week',
  program: 'program',
  gym: 'gym',
};
const CALIBRATION_PREFIX = 'calibration:';

function count(amount: number, one: string, many: string): string {
  return `${amount} ${amount === 1 ? one : many}`;
}

async function calibrationKeys(): Promise<string[]> {
  return (await AsyncStorage.getAllKeys()).filter((key) => key.startsWith(CALIBRATION_PREFIX));
}

/**
 * Reads a kind's summary with the reader its screens use, so the summary
 * matches what the app sees. A reader that throws on something it can't
 * read gives the unreadable summary, never an error.
 */
async function summarizeWith(read: () => Promise<string | null>): Promise<string> {
  try {
    return (await read()) ?? UNREADABLE;
  } catch {
    return UNREADABLE;
  }
}

async function describeProgram(): Promise<string | null> {
  // `getProgram` reads a saved program with no exercise list as an empty
  // one, which would read here as "0 exercises", so check the list first.
  const raw: unknown = JSON.parse((await AsyncStorage.getItem(SINGLE_KEYS.program)) ?? 'null');
  if (typeof raw !== 'object' || raw === null || !Array.isArray((raw as { exercises?: unknown }).exercises)) {
    return null;
  }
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

/** Whether a saved calibration has the exercise it belongs to, which is what the app reads it by. */
function isReadableCalibration(raw: string | null): boolean {
  try {
    const value: unknown = raw === null ? null : JSON.parse(raw);
    const exerciseId = typeof value === 'object' && value !== null ? (value as { exerciseId?: unknown }).exerciseId : null;
    return typeof exerciseId === 'string';
  } catch {
    return false;
  }
}

/** Calibration saves one key per exercise, so some can be readable and others not. */
function summarizeCalibrations(values: (string | null)[]): string | null {
  if (values.length === 0) {
    return null;
  }
  const readable = values.filter(isReadableCalibration).length;
  if (readable === 0) {
    return UNREADABLE;
  }
  const calibrated = count(readable, 'exercise calibrated', 'exercises calibrated');
  const unreadable = values.length - readable;
  return unreadable > 0 ? `${calibrated}, ${unreadable} can't be read` : calibrated;
}

async function describeWeek(now: Date): Promise<string> {
  const week = await getWeek(now);
  if (!week) {
    return 'Saved, but not in use this week';
  }
  return week.kind === 'light' ? 'Light week, for this week' : 'Big week, for this week';
}

/**
 * What each kind has saved: `null` when it has no key at all, otherwise a
 * few words on what the app reads from it, or that it can't be read. A key
 * that exists but can't be read still counts as saved, since that's the
 * kind of leftover a debug tool is for. `now` decides which week is this
 * week. Never throws for anything a key holds.
 */
export async function summarizeSavedData(now: Date): Promise<DataSummary> {
  const keys = new Set(await AsyncStorage.getAllKeys());
  const has = (kind: Exclude<DataKind, 'calibration'>) => keys.has(SINGLE_KEYS[kind]);
  const calibrationEntries = await AsyncStorage.multiGet([...keys].filter((key) => key.startsWith(CALIBRATION_PREFIX)));

  return {
    currentWorkout: has('currentWorkout') ? await summarizeWith(describeWorkout) : null,
    workouts: has('workouts') ? await summarizeWith(describeHistory) : null,
    week: has('week') ? await summarizeWith(() => describeWeek(now)) : null,
    calibration: summarizeCalibrations(calibrationEntries.map(([, value]) => value)),
    program: has('program') ? await summarizeWith(describeProgram) : null,
    gym: has('gym') ? await summarizeWith(describeGym) : null,
  };
}

/**
 * Removes one kind's saved data and nothing else. The workout keys go
 * through `workoutStorage`, whose writes are queued, so a slow save can't
 * land after the clear.
 */
export async function clearSavedData(kind: DataKind): Promise<void> {
  switch (kind) {
    case 'currentWorkout':
      return discardCurrentWorkout();
    case 'workouts':
      return clearFinishedWorkouts();
    case 'week':
      return clearWeek();
    case 'calibration': {
      const keys = await calibrationKeys();
      if (keys.length > 0) {
        await AsyncStorage.multiRemove(keys);
      }
      return;
    }
    default:
      await AsyncStorage.removeItem(SINGLE_KEYS[kind]);
  }
}

/** Removes every saved key, including any no kind covers, such as keys from older builds. */
export async function clearAllData(): Promise<void> {
  await AsyncStorage.clear();
}
