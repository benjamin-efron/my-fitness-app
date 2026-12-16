import AsyncStorage from '@react-native-async-storage/async-storage';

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
  weightUsed: number; // lbs
  time: TimeTaken;
  effort: number; // 1-5, thumbs scale
  notes: string; // "" if not provided
  calibratedAt: string; // ISO 8601 timestamp, set on every save
};

function calibrationKey(exerciseId: string): string {
  return `calibration:${exerciseId}`;
}

/**
 * Persists a calibration result under `calibration:<exerciseId>`,
 * stamping `calibratedAt` with the current time (any value on the
 * passed-in `result` is ignored). A second save for the same
 * exercise overwrites the first outright — re-calibration has no
 * history, per openspec/specs/exercise-calibration/spec.md.
 */
export async function saveCalibration(result: CalibrationResult): Promise<void> {
  const toStore: CalibrationResult = {
    ...result,
    calibratedAt: new Date().toISOString(),
  };

  await AsyncStorage.setItem(calibrationKey(result.exerciseId), JSON.stringify(toStore));
}

/**
 * Returns the stored calibration result for an exercise, or `null` if
 * it hasn't been calibrated yet. A saved result that can't be read or
 * doesn't fit also reads as `null`, so one damaged save leaves that
 * exercise uncalibrated instead of breaking every list that checks it.
 * Calibrating the exercise again replaces it.
 */
export async function getCalibration(exerciseId: string): Promise<CalibrationResult | null> {
  try {
    const raw = await AsyncStorage.getItem(calibrationKey(exerciseId));
    return raw === null ? null : readCalibration(JSON.parse(raw));
  } catch {
    return null;
  }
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
 * A parsed calibration as the app can use it, or `null` when anything is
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
    !isNumber(weightUsed) ||
    !Number.isInteger(effort) ||
    (effort as number) < 1 ||
    (effort as number) > 5 ||
    typeof notes !== 'string' ||
    typeof calibratedAt !== 'string' ||
    time === null
  ) {
    return null;
  }
  return { exerciseId, repsCompleted, weightUsed, time, effort: effort as number, notes, calibratedAt };
}

/**
 * Convenience wrapper for the list screen's calibrated badge — avoids
 * every caller re-deriving "exists" from `getCalibration`.
 */
export async function isCalibrated(exerciseId: string): Promise<boolean> {
  return (await getCalibration(exerciseId)) !== null;
}

/**
 * Stored calibration results for several exercises at once, keyed by
 * exercise id. Exercises that haven't been calibrated are left out.
 */
export async function getCalibrations(exerciseIds: string[]): Promise<Map<string, CalibrationResult>> {
  const results = await Promise.all(exerciseIds.map((exerciseId) => getCalibration(exerciseId)));
  const found = new Map<string, CalibrationResult>();
  results.forEach((result, index) => {
    if (result) {
      found.set(exerciseIds[index], result);
    }
  });
  return found;
}
