import { calibrationLine, weightIsOptional } from './calibration';
import type { CalibrationResult } from './calibrationStorage';

const result: CalibrationResult = {
  exerciseId: 'bench-press',
  repsCompleted: 12,
  weightUsed: 135,
  time: { kind: 'precise', seconds: 45 },
  effort: 4,
  notes: '',
  calibratedAt: '2026-01-01T00:00:00.000Z',
};

function using(...equipment: string[]) {
  return { id: 'x', name: 'x', primaryMuscles: [], secondaryMuscles: [], equipment };
}

describe('calibrationLine', () => {
  it('says the reps, weight and enjoyment, with words for VoiceOver', () => {
    expect(calibrationLine(result)).toEqual({ text: '12 reps at 135 lbs 👍', words: '12 reps at 135 lbs, thumbs up' });
  });

  it('leaves out a weight there is none of', () => {
    expect(calibrationLine({ ...result, repsCompleted: 1, weightUsed: null }).text).toBe('1 rep 👍');
  });
});

describe('weightIsOptional', () => {
  it.each(['bodyweight', 'none', 'band', 'suspension'])('is true for %s', (equipment) => {
    expect(weightIsOptional(using(equipment))).toBe(true);
  });

  it.each(['barbell', 'machine', 'kettlebell'])('is false for %s', (equipment) => {
    expect(weightIsOptional(using(equipment))).toBe(false);
  });
});
