import AsyncStorage from '@react-native-async-storage/async-storage';

const PROGRAM_KEY = 'program';

export type ProgramExerciseTarget = {
  exerciseId: string;
  weeklySets: number; // total target sets/week, set in Weekly Plan
  reps: number | null; // pre-filled from calibration if calibrated, else null until filled in
  weight: number | null; // lbs, pre-filled from calibration if calibrated, else null
  restSeconds: number; // pre-filled to 90, user-editable
};

export type Program = {
  exercises: ProgramExerciseTarget[]; // Weekly Plan's pool, one entry per exercise in the program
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
 * Returns the stored program, or `null` if none has been saved yet.
 *
 * A program holds at most one entry per exercise. Older builds could
 * save the same exercise twice, so any repeat of an `exerciseId` is
 * dropped here, keeping the first, before anything renders it.
 */
export async function getProgram(): Promise<Program | null> {
  const raw = await AsyncStorage.getItem(PROGRAM_KEY);

  if (raw === null) {
    return null;
  }

  const program = JSON.parse(raw) as Program;
  return { ...program, exercises: withoutDuplicateExercises(program.exercises) };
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
