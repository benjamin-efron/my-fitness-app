import { write } from '@/data/database';
import type { Database } from '@/data/database';
import { writeCalibration } from '@/data/calibrationStorage';
import type { CalibrationResult } from '@/data/calibrationStorage';
import type { Gym } from '@/data/gym';
import { writeGym } from '@/data/gymStorage';
import { writeProgram } from '@/data/programStorage';
import type { Program } from '@/data/programStorage';
import type { FinishedWorkout, Workout } from '@/data/workout';
import { writeWorkout } from '@/data/workoutStorage';

/** Data for the app to start with, in tests, screenshots and prototypes. Any kind left out isn't saved. */
export type SavedData = {
  gym?: Gym;
  calibrations?: CalibrationResult[];
  program?: Program;
  currentWorkout?: Workout;
  workouts?: FinishedWorkout[];
};

/** Saves `data` in an empty database exactly as given, dates included. */
export async function fillDatabase(db: Database, data: SavedData): Promise<void> {
  if (data.gym) {
    await writeGym(db, data.gym);
  }
  for (const calibration of data.calibrations ?? []) {
    await writeCalibration(db, calibration);
  }
  if (data.program) {
    await writeProgram(db, data.program);
  }
  for (const workout of data.workouts ?? []) {
    await writeWorkout(db, workout, workout.finishedAt);
  }
  if (data.currentWorkout) {
    await writeWorkout(db, data.currentWorkout, null);
  }
}

/** For tests: saves `data` the way the app would have. */
export function saveData(data: SavedData): Promise<void> {
  return write((db) => fillDatabase(db, data));
}
