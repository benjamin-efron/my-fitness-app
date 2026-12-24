import type { CalibrationResult } from '@/data/calibrationStorage';

/** A calibration of this exercise. Pass whatever should differ from the values here. */
export function calibration(exerciseId: string, overrides: Partial<CalibrationResult> = {}): CalibrationResult {
  return {
    exerciseId,
    repsCompleted: 10,
    weightUsed: 100,
    time: { kind: 'precise', seconds: 40 },
    effort: 3,
    notes: '',
    calibratedAt: '2026-01-01T00:00:00.000Z',
    ...overrides,
  };
}
