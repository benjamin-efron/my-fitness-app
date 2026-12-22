import type { CalibrationResult } from './calibrationStorage';
import { writeCalibration } from './calibrationStorage';
import { dropEveryTable, withDatabase } from './database';
import type { Gym } from './gym';
import { writeGym } from './gymStorage';
import type { Program } from './programStorage';
import { writeProgram } from './programStorage';
import type { FinishedWorkout, Workout } from './workout';
import { writeCurrentWorkout, writeFinishedWorkout } from './workoutStorage';

/**
 * Sample data for tests, screenshots and prototypes, typed by the app's own
 * types. A kind left out is saved as nothing.
 */
export type SeedData = {
  gym?: Gym;
  calibrations?: CalibrationResult[];
  program?: Program;
  currentWorkout?: Workout;
  workouts?: FinishedWorkout[]; // oldest first
};

/**
 * Replaces everything saved with exactly `data`, times included, since
 * screenshots of History need their own finish times. It joins the
 * database's queue straight away, so a read asked for after it, even
 * without waiting, sees the seeded data.
 */
export function seedSavedData(data: SeedData): Promise<void> {
  return withDatabase(async (db) => {
    await dropEveryTable(db);
    await db.withTransactionAsync(async () => {
      if (data.gym) {
        await writeGym(db, data.gym);
      }
      for (const calibration of data.calibrations ?? []) {
        await writeCalibration(db, calibration);
      }
      if (data.program) {
        await writeProgram(db, data.program);
      }
      // History first, so an unfinished workout that's finished later goes after it.
      for (const workout of data.workouts ?? []) {
        await writeFinishedWorkout(db, workout);
      }
      if (data.currentWorkout) {
        await writeCurrentWorkout(db, data.currentWorkout);
      }
    });
  });
}
