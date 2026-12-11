import type { CalibrationResult } from './calibrationStorage';
import {
  MAX_DAYS,
  emptyDays,
  formatDuration,
  hasPlacedSets,
  mismatchedTargets,
  placedSets,
  reconcile,
  secondsPerSet,
  summarizeDay,
  withDayAdded,
  withDayRemoved,
  withSetsOnDay,
  withoutUnknownExercises,
} from './dayPlan';
import type { Exercise } from './exercises';
import type { ProgramDay, ProgramExerciseTarget } from './programStorage';

function target(overrides: Partial<ProgramExerciseTarget> & { exerciseId: string }): ProgramExerciseTarget {
  return { weeklySets: 6, reps: 10, weight: 100, restSeconds: 90, ...overrides };
}

function calibration(overrides: Partial<CalibrationResult> & { exerciseId: string }): CalibrationResult {
  return {
    repsCompleted: 12,
    weightUsed: 100,
    time: { kind: 'precise', seconds: 40 },
    effort: 3,
    notes: '',
    calibratedAt: '2026-01-01T00:00:00.000Z',
    ...overrides,
  };
}

const bench: Exercise = {
  id: 'bench',
  name: 'Bench Press',
  primaryMuscles: ['chest'],
  secondaryMuscles: ['triceps', 'shoulders'],
  equipment: ['barbell'],
};
const dip: Exercise = {
  id: 'dip',
  name: 'Dip',
  primaryMuscles: ['triceps'],
  secondaryMuscles: ['chest'],
  equipment: ['bodyweight'],
};
const exercisesById = new Map([bench, dip].map((exercise) => [exercise.id, exercise]));

describe('placing sets on days', () => {
  it('adds an exercise to a day at the end, changes it, and takes it off at zero', () => {
    let days = emptyDays(2);
    days = withSetsOnDay(days, 0, 'bench', 3);
    days = withSetsOnDay(days, 0, 'dip', 2);
    days = withSetsOnDay(days, 1, 'bench', 3);
    expect(days).toEqual([
      { exercises: [{ exerciseId: 'bench', sets: 3 }, { exerciseId: 'dip', sets: 2 }] },
      { exercises: [{ exerciseId: 'bench', sets: 3 }] },
    ]);

    days = withSetsOnDay(days, 0, 'bench', 4);
    expect(days[0].exercises).toEqual([{ exerciseId: 'bench', sets: 4 }, { exerciseId: 'dip', sets: 2 }]);

    days = withSetsOnDay(days, 0, 'dip', 0);
    expect(days[0].exercises).toEqual([{ exerciseId: 'bench', sets: 4 }]);
    expect(placedSets(days, 'bench')).toBe(7);
  });

  it('adds days up to seven and never removes the last one', () => {
    let days = emptyDays(1);
    for (let i = 0; i < 10; i += 1) {
      days = withDayAdded(days);
    }
    expect(days).toHaveLength(MAX_DAYS);

    expect(withDayRemoved(emptyDays(1), 0)).toHaveLength(1);
  });

  it('removes a day with its sets, and the days after it move up', () => {
    const days: ProgramDay[] = [
      { exercises: [{ exerciseId: 'bench', sets: 3 }] },
      { exercises: [{ exerciseId: 'dip', sets: 2 }] },
      { exercises: [{ exerciseId: 'bench', sets: 1 }] },
    ];
    expect(withDayRemoved(days, 1)).toEqual([days[0], days[2]]);
  });

  it('drops day entries for exercises no longer in the program', () => {
    const days: ProgramDay[] = [{ exercises: [{ exerciseId: 'bench', sets: 3 }, { exerciseId: 'dip', sets: 2 }] }];
    expect(withoutUnknownExercises(days, [target({ exerciseId: 'dip' })])).toEqual([
      { exercises: [{ exerciseId: 'dip', sets: 2 }] },
    ]);
  });

  it('knows whether any day has sets', () => {
    expect(hasPlacedSets(emptyDays(3))).toBe(false);
    expect(hasPlacedSets([{ exercises: [] }, { exercises: [{ exerciseId: 'bench', sets: 1 }] }])).toBe(true);
  });
});

describe('reconciling days with weekly targets', () => {
  const days: ProgramDay[] = [
    { exercises: [{ exerciseId: 'bench', sets: 3 }, { exerciseId: 'dip', sets: 4 }] },
    { exercises: [{ exerciseId: 'bench', sets: 2 }] },
  ];

  it('says how many sets are placed against the weekly target', () => {
    expect(reconcile(days, target({ exerciseId: 'bench', weeklySets: 6 }))).toEqual({ placed: 5, weekly: 6, difference: -1 });
    expect(reconcile(days, target({ exerciseId: 'dip', weeklySets: 3 }))).toEqual({ placed: 4, weekly: 3, difference: 1 });
  });

  it('lists only the targets that do not add up, including ones on no day', () => {
    const targets = [
      target({ exerciseId: 'bench', weeklySets: 5 }),
      target({ exerciseId: 'dip', weeklySets: 3 }),
      target({ exerciseId: 'row', weeklySets: 4 }),
    ];
    expect(mismatchedTargets(days, targets).map((t) => t.exerciseId)).toEqual(['dip', 'row']);
  });
});

describe('time per set', () => {
  it("scales a precise calibration time from the calibration set's reps to the target's", () => {
    // 40 s for 12 reps to failure is 10 s per 3 reps, so 30 s for 9 reps.
    const precise = calibration({ exerciseId: 'bench', repsCompleted: 12, time: { kind: 'precise', seconds: 40 } });
    expect(secondsPerSet(target({ exerciseId: 'bench', reps: 9 }), precise)).toEqual({ seconds: 30, rough: false });
    // With no reps on the target it assumes 10, so it's a rough guess.
    const noReps = secondsPerSet(target({ exerciseId: 'bench', reps: null }), precise);
    expect(noReps.seconds).toBeCloseTo(33.33, 1);
    expect(noReps.rough).toBe(true);
  });

  it('falls back to the moderate rate for a calibration with no usable time', () => {
    const broken = { ...calibration({ exerciseId: 'bench' }), time: undefined } as unknown as CalibrationResult;
    expect(secondsPerSet(target({ exerciseId: 'bench', reps: 8 }), broken)).toEqual({ seconds: 32, rough: true });
  });

  it('uses reps times the bucket rate for an approximate time', () => {
    const short = calibration({ exerciseId: 'bench', time: { kind: 'approximate', bucket: 'short' } });
    const long = calibration({ exerciseId: 'bench', time: { kind: 'approximate', bucket: 'long' } });
    expect(secondsPerSet(target({ exerciseId: 'bench', reps: 8 }), short)).toEqual({ seconds: 24, rough: true });
    expect(secondsPerSet(target({ exerciseId: 'bench', reps: 8 }), long)).toEqual({ seconds: 40, rough: true });
  });

  it('uses 4 seconds a rep with no calibration, and 10 reps while the target has none', () => {
    expect(secondsPerSet(target({ exerciseId: 'bench', reps: 8 }), undefined)).toEqual({ seconds: 32, rough: true });
    expect(secondsPerSet(target({ exerciseId: 'bench', reps: null }), undefined)).toEqual({ seconds: 40, rough: true });
  });
});

describe('summarizeDay', () => {
  const targets = [
    target({ exerciseId: 'bench', restSeconds: 90 }),
    target({ exerciseId: 'dip', reps: 12, restSeconds: 60 }),
  ];

  it('adds up sets, direct and indirect sets per muscle group, time and effort', () => {
    const day: ProgramDay = {
      exercises: [{ exerciseId: 'dip', sets: 2 }, { exerciseId: 'bench', sets: 4 }],
    };
    const calibrations = new Map([['bench', calibration({ exerciseId: 'bench', effort: 4, repsCompleted: 10 })]]);

    const summary = summarizeDay(day, targets, exercisesById, calibrations);

    expect(summary.totalSets).toBe(6);
    // In the tier order: chest, shoulders, triceps.
    expect(summary.muscleGroups).toEqual([
      { muscleGroup: 'chest', direct: 4, indirect: 2 },
      { muscleGroup: 'shoulders', direct: 0, indirect: 4 },
      { muscleGroup: 'triceps', direct: 2, indirect: 4 },
    ]);
    // Bench: 4 × (40 s precise for 10 reps + 90 s rest) = 520. Dip, uncalibrated: 2 × (4 s × 12 reps + 60 s rest) = 216.
    expect(summary.estimatedSeconds).toBe(736);
    expect(summary.roughEstimateFor).toEqual(['Dip']);
    expect(summary.effort).toEqual({ byEffort: { 1: 0, 2: 0, 3: 0, 4: 1, 5: 0 }, notCalibrated: 1 });
  });

  it('skips entries whose exercise or target is missing', () => {
    const day: ProgramDay = {
      exercises: [{ exerciseId: 'gone', sets: 3 }, { exerciseId: 'bench', sets: 1 }],
    };
    const summary = summarizeDay(day, [targets[0]], exercisesById, new Map());
    expect(summary.totalSets).toBe(1);
    expect(summary.effort.notCalibrated).toBe(1);
  });

  it('is all zeros for an empty day', () => {
    const summary = summarizeDay({ exercises: [] }, targets, exercisesById, new Map());
    expect(summary).toEqual({
      totalSets: 0,
      muscleGroups: [],
      estimatedSeconds: 0,
      roughEstimateFor: [],
      effort: { byEffort: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 }, notCalibrated: 0 },
    });
  });
});

describe('formatDuration', () => {
  it('rounds to the nearest 5 minutes, never below 5, and uses hours past an hour', () => {
    expect(formatDuration(0)).toBe('0 min');
    expect(formatDuration(30)).toBe('about 5 min');
    expect(formatDuration(736)).toBe('about 10 min');
    expect(formatDuration(45 * 60)).toBe('about 45 min');
    expect(formatDuration(60 * 60)).toBe('about 1 h');
    expect(formatDuration(64 * 60)).toBe('about 1 h 5 min');
  });
});
