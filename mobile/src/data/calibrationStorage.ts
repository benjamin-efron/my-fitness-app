import { insertRows, isNumber, isOptionalNumber, read, write } from './database';
import type { Database, Row } from './database';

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
 * Saves a calibration, stamping `calibratedAt` with the current time (any
 * value on the passed-in `result` is ignored). A second save for the same
 * exercise replaces the first outright: re-calibration has no history, per
 * openspec/specs/exercise-calibration/spec.md.
 */
export function saveCalibration(result: CalibrationResult): Promise<void> {
  const stamped = { ...result, calibratedAt: new Date().toISOString() };
  return write((db) => writeCalibration(db, stamped));
}

/** Replaces the exercise's calibration with this one, as it is, except that a weight of 0 means none. */
export async function writeCalibration(db: Database, result: CalibrationResult): Promise<void> {
  const { time } = result;
  await db.runAsync('DELETE FROM calibration WHERE exercise_id = $1', [result.exerciseId]);
  const row = {
    exercise_id: result.exerciseId,
    reps_completed: result.repsCompleted,
    weight_used: result.weightUsed || null,
    time_kind: time.kind,
    time_seconds: time.kind === 'precise' ? time.seconds : null,
    time_bucket: time.kind === 'approximate' ? time.bucket : null,
    effort: result.effort,
    notes: result.notes,
    calibrated_at: result.calibratedAt,
  };
  await insertRows(db, 'calibration', Object.keys(row) as (keyof typeof row)[], [row]);
}

/** Removes every calibration. */
export async function clearCalibrations(): Promise<void> {
  await write((db) => db.runAsync('DELETE FROM calibration'));
}

/**
 * Returns the saved calibration for an exercise, or `null` if it hasn't been
 * calibrated yet. A saved one that can't be read or doesn't fit also reads as
 * `null`, so one damaged save leaves that exercise uncalibrated instead of
 * breaking every list that checks it. Calibrating the exercise again replaces
 * it.
 */
export async function getCalibration(exerciseId: string): Promise<CalibrationResult | null> {
  try {
    const [row] = await read((db) =>
      db.getAllAsync<Row>('SELECT * FROM calibration WHERE exercise_id = $1', [exerciseId])
    );
    return row ? readCalibration(row) : null;
  } catch {
    return null;
  }
}

/**
 * Saved calibrations for several exercises at once, by exercise id. Exercises
 * that haven't been calibrated, or whose calibration can't be read, are left
 * out.
 */
export async function getCalibrations(exerciseIds: string[]): Promise<Map<string, CalibrationResult>> {
  const wanted = new Set(exerciseIds);
  const found = new Map<string, CalibrationResult>();
  let rows: Row[];
  try {
    rows = await read((db) => db.getAllAsync<Row>('SELECT * FROM calibration'));
  } catch {
    return found;
  }
  for (const row of rows) {
    const calibration = readCalibration(row);
    if (calibration && wanted.has(calibration.exerciseId)) {
      found.set(calibration.exerciseId, calibration);
    }
  }
  return found;
}

function readTime({ time_kind: kind, time_seconds: seconds, time_bucket: bucket }: Row): TimeTaken | null {
  if (kind === 'precise' && isNumber(seconds)) {
    return { kind, seconds };
  }
  if (kind === 'approximate' && (bucket === 'short' || bucket === 'moderate' || bucket === 'long')) {
    return { kind, bucket };
  }
  return null;
}

/** A saved calibration as the app can use it, or `null` when anything is missing or the wrong kind. */
function readCalibration(row: Row): CalibrationResult | null {
  const { exercise_id: exerciseId, reps_completed: repsCompleted, weight_used: weightUsed } = row;
  const { effort, notes, calibrated_at: calibratedAt } = row;
  const time = readTime(row);
  if (
    typeof exerciseId !== 'string' ||
    !isNumber(repsCompleted) ||
    !isOptionalNumber(weightUsed) ||
    !isNumber(effort) ||
    !Number.isInteger(effort) ||
    effort < 1 ||
    effort > 5 ||
    typeof notes !== 'string' ||
    typeof calibratedAt !== 'string' ||
    time === null
  ) {
    return null;
  }
  return { exerciseId, repsCompleted, weightUsed, time, effort, notes, calibratedAt };
}
