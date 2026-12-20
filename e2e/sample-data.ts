import type { CalibrationResult } from '@/data/calibrationStorage';
import type { Gym } from '@/data/gym';
import type { Program } from '@/data/programStorage';
import type { FinishedWorkout, LoggedExercise, Workout } from '@/data/workout';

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

function calibrated(exerciseId: string, repsCompleted: number, weightUsed: number | null): CalibrationResult {
  return { ...calibration, exerciseId, repsCompleted, weightUsed, notes: '' };
}

/**
 * Every program exercise calibrated, which covers 9 of the 12 muscle groups:
 * calves, core and forearms have nothing, and biceps and quads are only
 * worked indirectly.
 */
export const coverageSampleData: Record<string, unknown> = {
  ...sampleData,
  'calibration:pull_up': calibrated('pull_up', 8, null),
  'calibration:barbell_back_squat': calibrated('barbell_back_squat', 10, 185),
  'calibration:romanian_deadlift': calibrated('romanian_deadlift', 10, 135),
};

/**
 * Day 1 of the split program, half done: Bench Press has all three sets,
 * the last at a heavier weight, and Back Squat has one of three.
 */
const workoutInProgress: Workout = {
  dayNumber: 1,
  startedAt: '2026-01-05T17:30:00.000Z',
  exercises: [
    {
      exerciseId: 'barbell_bench_press',
      name: 'Barbell Bench Press',
      plannedSets: 3,
      plannedReps: 9,
      plannedWeight: 135,
      sets: [
        { reps: 9, weight: 135, done: true },
        { reps: 9, weight: 135, done: true },
        { reps: 8, weight: 140, done: true },
      ],
    },
    {
      exerciseId: 'barbell_back_squat',
      name: 'Barbell Back Squat',
      plannedSets: 3,
      plannedReps: 10,
      plannedWeight: 185,
      sets: [
        { reps: 10, weight: 185, done: true },
        { reps: 10, weight: 185, done: false },
        { reps: 10, weight: 185, done: false },
      ],
    },
  ],
};

/** The split program with an unfinished workout, as if the app was closed mid-workout. */
export const workoutSampleData: Record<string, unknown> = {
  ...splitSampleData,
  currentWorkout: workoutInProgress,
};

/** One exercise of a finished workout, with its sets all at one weight (`null` for none). */
function done(
  exerciseId: string,
  name: string,
  plannedSets: number,
  weight: number | null,
  reps: number[]
): LoggedExercise {
  return {
    exerciseId,
    name,
    plannedSets,
    plannedReps: reps[0] ?? 10,
    plannedWeight: weight,
    sets: reps.map((count) => ({ reps: count, weight })),
  };
}

/** A finished workout of one of the split program's days, done at 18:00 UTC on `date`, which is the same day in the Americas and Europe. */
function finishedOn(date: string, dayNumber: number, exercises: LoggedExercise[]): FinishedWorkout {
  return { dayNumber, startedAt: `${date}T18:00:00.000Z`, finishedAt: `${date}T19:00:00.000Z`, exercises };
}

const benchPress = (reps: number[]) => done('barbell_bench_press', 'Barbell Bench Press', 3, 135, reps);
const backSquat = (reps: number[]) => done('barbell_back_squat', 'Barbell Back Squat', 3, 185, reps);
const pullUp = (reps: number[]) => done('pull_up', 'Pull-Up', 4, null, reps);
const romanianDeadlift = (reps: number[]) => done('romanian_deadlift', 'Romanian Deadlift', 2, 135, reps);

/**
 * The time History screenshots are taken at: Thursday, December 10, 2026,
 * so the newest sample week is the current one.
 */
export const historyNow = '2026-12-10T20:00:00.000Z';

/**
 * Nine finished workouts over six weeks, as of `historyNow`: two so far this
 * week (Monday and Wednesday), and two the week before, which is split between
 * November and December. November also has a busy week with one set short on
 * Romanian Deadlift, a week with Back Squat skipped, and the week of
 * November 9 off.
 */
export const historySampleData: Record<string, unknown> = {
  ...splitSampleData,
  workouts: [
    finishedOn('2026-11-03', 1, [benchPress([9, 9, 8]), backSquat([10, 10, 9])]),
    finishedOn('2026-11-17', 1, [benchPress([9, 9]), backSquat([])]),
    finishedOn('2026-11-23', 1, [benchPress([9, 9, 8]), backSquat([10, 10, 9])]),
    finishedOn('2026-11-25', 2, [pullUp([8, 8, 7, 6]), romanianDeadlift([10])]),
    finishedOn('2026-11-27', 3, [benchPress([9, 9, 9]), backSquat([10, 9])]),
    finishedOn('2026-11-30', 1, [benchPress([9, 9, 9]), backSquat([10, 10, 10])]),
    finishedOn('2026-12-02', 2, [pullUp([8, 8, 8, 7]), romanianDeadlift([10, 9])]),
    finishedOn('2026-12-07', 1, [benchPress([9, 9, 8]), backSquat([10, 10, 10])]),
    finishedOn('2026-12-09', 2, [pullUp([8, 8, 8, 7]), romanianDeadlift([10, 10])]),
  ],
};

/**
 * A small home gym: dumbbells, a cable and a machine, with no barbell, so
 * the program's barbell exercises aren't offered while "My gym only" is on.
 */
const gym: Gym = {
  equipment: ['dumbbell', 'cable', 'machine'],
  updatedAt: '2026-12-01T00:00:00.000Z',
};

export const gymSampleData: Record<string, unknown> = {
  ...sampleData,
  gym,
};

/**
 * The split program with every weekly target on its days (Romanian Deadlift's
 * third set placed on Day 2), so the days hold the usual 18 sets a light week
 * trims from. Light and big weeks start from the days, not the weekly targets.
 */
const weekProgram: Program = {
  ...splitProgram,
  days: splitProgram.days.map((day) => ({
    exercises: day.exercises.map((entry) =>
      entry.exerciseId === 'romanian_deadlift' ? { ...entry, sets: 3 } : entry
    ),
  })),
};

/**
 * That program with nothing logged this week, for planning a light or big
 * week. Screens using it fix the clock at `historyNow`, a Thursday, so
 * "this week" is the week of December 7.
 */
export const weekSampleData: Record<string, unknown> = {
  ...splitSampleData,
  program: weekProgram,
};

/**
 * Something saved for every kind the debug tools clear except this week:
 * history, calibrations, the split program, a gym and an unfinished workout.
 */
export const debugSampleData: Record<string, unknown> = {
  ...historySampleData,
  ...coverageSampleData,
  program: splitProgram,
  gym,
  currentWorkout: workoutInProgress,
};
