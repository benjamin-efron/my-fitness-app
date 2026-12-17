import AsyncStorage from '@react-native-async-storage/async-storage';

import { MAX_DAYS } from './dayPlan';

const PROGRAM_KEY = 'program';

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
 * Persists the single active program under the `program` key,
 * stamping `updatedAt` with the current time (any value on the
 * passed-in `program` is ignored). A second save overwrites the
 * first outright — there's no program history and no collection of
 * named programs, matching `saveCalibration`'s convention in
 * `src/data/calibrationStorage.ts`.
 */
export async function saveProgram(program: Program): Promise<void> {
  const toStore: Program = {
    ...program,
    updatedAt: new Date().toISOString(),
  };

  await AsyncStorage.setItem(PROGRAM_KEY, JSON.stringify(toStore));
}

/**
 * Returns the stored program, or `null` if none has been saved yet or
 * what's saved is damaged. It throws if storage can't be read at all, so a
 * program that's still there isn't mistaken for none and replaced.
 *
 * A program holds at most one entry per exercise. Older builds could
 * save the same exercise twice, so any repeat of an `exerciseId` is
 * dropped here, keeping the first, before anything renders it.
 *
 * Programs saved before there were days have no `days`, so they read as
 * not yet split. Days past the seventh are dropped, and so are day
 * entries that don't fit (not a whole number of sets above 0, an exercise that isn't in the weekly targets, or the same
 * exercise twice on one day) are dropped rather than crashing a screen.
 */
export async function getProgram(): Promise<Program | null> {
  const raw = await AsyncStorage.getItem(PROGRAM_KEY);

  if (raw === null) {
    return null;
  }

  const program = parseProgram(raw);
  if (program === null) {
    return null;
  }
  const exercises = withoutDuplicateExercises(program.exercises);
  return {
    ...program,
    exercises,
    days: cleanDays(program.days, exercises),
    warmupExerciseIds: Array.isArray(program.warmupExerciseIds) ? program.warmupExerciseIds : [],
  };
}

function parseProgram(raw: string): Program | null {
  try {
    const parsed: unknown = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? (parsed as Program) : null;
  } catch {
    return null;
  }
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
