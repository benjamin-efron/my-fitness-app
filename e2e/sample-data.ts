import type { CalibrationResult } from '@/data/calibrationStorage';
import type { Program } from '@/data/programStorage';

/** Saved data to start the app with, by storage key. Typed, so it can't drift from what the app really saves. */

const program: Program = {
  exercises: [
    { exerciseId: 'barbell_bench_press', weeklySets: 6, reps: 9, weight: 135, restSeconds: 90 },
    { exerciseId: 'pull_up', weeklySets: 4, reps: 8, weight: null, restSeconds: 90 },
    { exerciseId: 'barbell_back_squat', weeklySets: 5, reps: 10, weight: 185, restSeconds: 120 },
    { exerciseId: 'romanian_deadlift', weeklySets: 3, reps: null, weight: null, restSeconds: 90 },
  ],
  days: [],
  warmupExerciseIds: ['arm_circles', 'cat_cow'],
  updatedAt: '2026-01-01T00:00:00.000Z',
};

/** The same program split into three days, with Romanian Deadlift placed one set short of its weekly target. */
const splitProgram: Program = {
  ...program,
  days: [
    {
      exercises: [
        { exerciseId: 'barbell_bench_press', sets: 3 },
        { exerciseId: 'barbell_back_squat', sets: 3 },
      ],
    },
    {
      exercises: [
        { exerciseId: 'pull_up', sets: 4 },
        { exerciseId: 'romanian_deadlift', sets: 2 },
      ],
    },
    {
      exercises: [
        { exerciseId: 'barbell_bench_press', sets: 3 },
        { exerciseId: 'barbell_back_squat', sets: 2 },
      ],
    },
  ],
};

const calibration: CalibrationResult = {
  exerciseId: 'barbell_bench_press',
  repsCompleted: 12,
  weightUsed: 135,
  time: { kind: 'precise', seconds: 40 },
  effort: 4,
  notes: 'Felt strong',
  calibratedAt: '2026-01-01T00:00:00.000Z',
};

export const sampleData: Record<string, unknown> = {
  program,
  'calibration:barbell_bench_press': calibration,
};

export const splitSampleData: Record<string, unknown> = {
  ...sampleData,
  program: splitProgram,
};

function calibrated(exerciseId: string, repsCompleted: number, weightUsed: number): CalibrationResult {
  return { ...calibration, exerciseId, repsCompleted, weightUsed, notes: '' };
}

/**
 * Every program exercise calibrated, which covers 7 of the 12 muscle groups:
 * calves, core and forearms have nothing, and biceps and quads are only
 * worked indirectly.
 */
export const coverageSampleData: Record<string, unknown> = {
  ...sampleData,
  'calibration:pull_up': calibrated('pull_up', 8, 0),
  'calibration:barbell_back_squat': calibrated('barbell_back_squat', 10, 185),
  'calibration:romanian_deadlift': calibrated('romanian_deadlift', 10, 135),
};
