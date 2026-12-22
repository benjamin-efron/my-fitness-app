import type { SQLiteDatabase } from 'expo-sqlite';

import { withDatabase } from './database';

/**
 * How long a calibration's failure set took. A discriminated union
 * (rather than two nullable fields) so a stored result can't end up
 * with both a precise time and a bucket, or neither — see
 * openspec/specs/exercise-calibration/spec.md.
 */
export type TimeTaken =
  | { kind: 'precise'; seconds: number } // stopwatch or typed directly
  | { kind: 'approximate'; bucket: 'short' | 'moderate' | 'long' };

export type CalibrationResult = {
  exerciseId: string;
  repsCompleted: number; // reps to failure at weightUsed
  weightUsed: number | null; // lbs, or null for none
  time: TimeTaken;
  effort: number; // 1-5, how much the user enjoys it: `ENJOYMENT` in calibration.ts
  notes: string; // "" if not provided
  calibratedAt: string; // ISO 8601 timestamp, set on every save
};

/**
 * Saves a calibration result in the `calibration` table, stamping
 * `calibratedAt` with the current time (any value on the passed-in
 * `result` is ignored). A second save for the same exercise replaces the
 * first outright — re-calibration has no history, per
 * openspec/specs/exercise-calibration/spec.md.
 */
export function saveCalibration(result: CalibrationResult): Promise<void> {
  const toStore: CalibrationResult = {
    ...result,
    calibratedAt: new Date().toISOString(),
  };
  return withDatabase((db) => db.withTransactionAsync(() => writeCalibration(db, toStore)));
}

/** Replaces an exercise's calibration with exactly `result`, time included. Run it inside a transaction. */
export async function writeCalibration(db: SQLiteDatabase, result: CalibrationResult): Promise<void> {
  const { time } = result;
  await db.runAsync('DELETE FROM calibration WHERE exercise_id = ?', [result.exerciseId]);
  await db.runAsync(
    `INSERT INTO calibration
      (exercise_id, reps_completed, weight_used, time_kind, time_seconds, time_bucket, effort, notes, calibrated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      result.exerciseId,
      result.repsCompleted,
      result.weightUsed,
      time.kind,
      time.kind === 'precise' ? time.seconds : null,
      time.kind === 'approximate' ? time.bucket : null,
      result.effort,
      result.notes,
      result.calibratedAt,
    ]
  );
}

type CalibrationRow = {
  exercise_id: unknown;
  reps_completed: unknown;
  weight_used: unknown;
  time_kind: unknown;
  time_seconds: unknown;
  time_bucket: unknown;
  effort: unknown;
  notes: unknown;
  calibrated_at: unknown;
};

/** A row as the object `readCalibration` checks, unchecked. */
function fromRow(row: CalibrationRow): Record<string, unknown> {
  const time =
    row.time_kind === 'precise'
      ? { kind: row.time_kind, seconds: row.time_seconds }
      : { kind: row.time_kind, bucket: row.time_bucket };
  return {
    exerciseId: row.exercise_id,
    repsCompleted: row.reps_completed,
    weightUsed: row.weight_used,
    time,
    effort: row.effort,
    notes: row.notes,
    calibratedAt: row.calibrated_at,
  };
}

/**
 * Every saved calibration, unchecked, for `readCalibration`. Throws when the
 * table can't be queried. Exported so the debug screen counts the same rows
 * as damaged that the rest of the app ignores.
 */
export async function readCalibrationRows(db: SQLiteDatabase): Promise<Record<string, unknown>[]> {
  const rows = await db.getAllAsync<CalibrationRow>('SELECT * FROM calibration ORDER BY exercise_id');
  return rows.map(fromRow);
}

/**
 * Returns the stored calibration result for an exercise, or `null` if
 * it hasn't been calibrated yet. A saved result that can't be read or
 * doesn't fit also reads as `null`, and so does every calibration when the
 * table has an older shape, so one damaged save leaves that exercise
 * uncalibrated instead of breaking every list that checks it. Calibrating
 * the exercise again replaces it.
 */
export function getCalibration(exerciseId: string): Promise<CalibrationResult | null> {
  return withDatabase(async (db) => {
    try {
      const row = await db.getFirstAsync<CalibrationRow>('SELECT * FROM calibration WHERE exercise_id = ?', [exerciseId]);
      return row === null ? null : readCalibration(fromRow(row));
    } catch {
      return null;
    }
  });
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

function readTime(value: unknown): TimeTaken | null {
  if (!isRecord(value)) {
    return null;
  }
  if (value.kind === 'precise' && isNumber(value.seconds)) {
    return { kind: 'precise', seconds: value.seconds };
  }
  if (value.kind === 'approximate' && (value.bucket === 'short' || value.bucket === 'moderate' || value.bucket === 'long')) {
    return { kind: 'approximate', bucket: value.bucket };
  }
  return null;
}

/**
 * A saved calibration as the app can use it, or `null` when anything is
 * missing or the wrong kind. Exported so the debug screen counts the same
 * calibrations as damaged that the rest of the app ignores.
 */
export function readCalibration(value: unknown): CalibrationResult | null {
  if (!isRecord(value)) {
    return null;
  }
  const { exerciseId, repsCompleted, weightUsed, effort, notes, calibratedAt } = value;
  const time = readTime(value.time);
  if (
    typeof exerciseId !== 'string' ||
    !isNumber(repsCompleted) ||
    !(weightUsed === null || isNumber(weightUsed)) ||
    !Number.isInteger(effort) ||
    (effort as number) < 1 ||
    (effort as number) > 5 ||
    typeof notes !== 'string' ||
    typeof calibratedAt !== 'string' ||
    time === null
  ) {
    return null;
  }
  // Weight used to be required, so 0 is what was typed when there was none.
  return { exerciseId, repsCompleted, weightUsed: weightUsed || null, time, effort: effort as number, notes, calibratedAt };
}

/**
 * Stored calibration results for several exercises at once, keyed by
 * exercise id in the order asked for. Exercises that haven't been
 * calibrated, or whose calibration can't be read, are left out. Every
 * calibration is read and the ones asked for kept, rather than building a
 * query with hundreds of parameters.
 */
export function getCalibrations(exerciseIds: string[]): Promise<Map<string, CalibrationResult>> {
  return withDatabase(async (db) => {
    const byId = new Map<string, CalibrationResult>();
    try {
      for (const row of await readCalibrationRows(db)) {
        const result = readCalibration(row);
        if (result) {
          byId.set(result.exerciseId, result);
        }
      }
    } catch {
      // A table of an older shape: nothing is calibrated.
    }
    const found = new Map<string, CalibrationResult>();
    for (const exerciseId of exerciseIds) {
      const result = byId.get(exerciseId);
      if (result) {
        found.set(exerciseId, result);
      }
    }
    return found;
  });
}
