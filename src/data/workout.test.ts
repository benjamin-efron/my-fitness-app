import type { Exercise } from './exercises';
import type { Program } from './programStorage';
import {
  firstUnfinishedExerciseId,
  formatPlan,
  formatSets,
  formatWeight,
  isExerciseDone,
  parseTypedReps,
  parseTypedWeight,
  repOptions,
  startWorkout,
  steppedWeight,
  withLastSetRemoved,
  withSetLogged,
  withWeight,
  workoutProgress,
} from './workout';
import type { Workout, WorkoutExercise } from './workout';

function exercise(id: string, name: string): Exercise {
  return { id, name, primaryMuscles: ['chest'], secondaryMuscles: [], equipment: ['barbell'] };
}

const exercisesById = new Map<string, Exercise>([
  ['bench-press', exercise('bench-press', 'Bench Press')],
  ['squat', exercise('squat', 'Squat')],
  ['pull-up', exercise('pull-up', 'Pull-Up')],
]);

const program: Program = {
  exercises: [
    { exerciseId: 'bench-press', weeklySets: 6, reps: 10, weight: 135, restSeconds: 90 },
    { exerciseId: 'squat', weeklySets: 4, reps: 5, weight: 225, restSeconds: 120 },
    { exerciseId: 'pull-up', weeklySets: 4, reps: null, weight: null, restSeconds: 90 },
    { exerciseId: 'retired-lift', weeklySets: 2, reps: 8, weight: 50, restSeconds: 60 },
  ],
  days: [
    {
      exercises: [
        { exerciseId: 'squat', sets: 2 },
        { exerciseId: 'retired-lift', sets: 2 },
        { exerciseId: 'bench-press', sets: 3 },
      ],
    },
    { exercises: [{ exerciseId: 'pull-up', sets: 4 }] },
  ],
  warmupExerciseIds: [],
  updatedAt: '2026-01-01T00:00:00.000Z',
};

function workoutExercise(overrides: Partial<WorkoutExercise> & { exerciseId: string }): WorkoutExercise {
  return {
    name: overrides.exerciseId,
    plannedSets: 3,
    plannedReps: 10,
    plannedWeight: 135,
    weight: 135,
    sets: [],
    ...overrides,
  };
}

function workout(exercises: WorkoutExercise[]): Workout {
  return { dayNumber: 1, startedAt: '2026-01-01T10:00:00.000Z', exercises };
}

describe('startWorkout', () => {
  it("copies the day's plan in the day's order, with reps and weight from the weekly targets and no sets logged", () => {
    const started = startWorkout(program, 0, exercisesById, '2026-02-01T09:00:00.000Z');

    expect(started).toEqual({
      dayNumber: 1,
      startedAt: '2026-02-01T09:00:00.000Z',
      exercises: [
        { exerciseId: 'squat', name: 'Squat', plannedSets: 2, plannedReps: 5, plannedWeight: 225, weight: 225, sets: [] },
        {
          exerciseId: 'bench-press',
          name: 'Bench Press',
          plannedSets: 3,
          plannedReps: 10,
          plannedWeight: 135,
          weight: 135,
          sets: [],
        },
      ],
    });
  });

  it('leaves out exercises that are not in the exercise database', () => {
    const started = startWorkout(program, 0, exercisesById, '2026-02-01T09:00:00.000Z');

    expect(started.exercises.map((entry) => entry.exerciseId)).not.toContain('retired-lift');
  });

  it('keeps no reps and no weight as null when the weekly target has none', () => {
    const started = startWorkout(program, 1, exercisesById, '2026-02-01T09:00:00.000Z');

    expect(started.dayNumber).toBe(2);
    expect(started.exercises[0]).toMatchObject({ plannedReps: null, plannedWeight: null, weight: null });
  });

  it('is a copy: changing the program afterwards does not change the workout', () => {
    const changing: Program = JSON.parse(JSON.stringify(program));
    const started = startWorkout(changing, 0, exercisesById, '2026-02-01T09:00:00.000Z');

    changing.exercises[0].weight = 185;
    changing.days[0].exercises[2].sets = 5;

    expect(started.exercises[1]).toMatchObject({ plannedSets: 3, plannedWeight: 135, weight: 135 });
  });
});

describe('repOptions', () => {
  it('offers the planned reps and two either side', () => {
    expect(repOptions(10)).toEqual([8, 9, 10, 11, 12]);
  });

  it('offers 1 to 5 when the plan is so low the window would go below 1', () => {
    expect(repOptions(2)).toEqual([1, 2, 3, 4, 5]);
    expect(repOptions(1)).toEqual([1, 2, 3, 4, 5]);
  });

  it('centres on 10 when the plan has no reps', () => {
    expect(repOptions(null)).toEqual([8, 9, 10, 11, 12]);
  });
});

describe('logging sets', () => {
  it('logs a set at the given reps and the current weight, at the end of the list', () => {
    const start = workout([workoutExercise({ exerciseId: 'bench-press', sets: [{ reps: 10, weight: 135 }] })]);

    const logged = withSetLogged(withWeight(start, 'bench-press', 145), 'bench-press', 8);

    expect(logged.exercises[0].sets).toEqual([
      { reps: 10, weight: 135 },
      { reps: 8, weight: 145 },
    ]);
  });

  it('logs past the planned sets', () => {
    let current = workout([workoutExercise({ exerciseId: 'bench-press', plannedSets: 1 })]);
    current = withSetLogged(current, 'bench-press', 10);
    current = withSetLogged(current, 'bench-press', 9);

    expect(current.exercises[0].sets).toHaveLength(2);
    expect(isExerciseDone(current.exercises[0])).toBe(true);
  });

  it('leaves other exercises alone', () => {
    const start = workout([workoutExercise({ exerciseId: 'bench-press' }), workoutExercise({ exerciseId: 'squat' })]);

    const logged = withSetLogged(start, 'squat', 5);

    expect(logged.exercises[0].sets).toEqual([]);
    expect(logged.exercises[1].sets).toEqual([{ reps: 5, weight: 135 }]);
  });

  it('takes back only the last set, and does nothing with no sets', () => {
    const start = workout([
      workoutExercise({
        exerciseId: 'bench-press',
        sets: [
          { reps: 10, weight: 135 },
          { reps: 9, weight: 135 },
        ],
      }),
    ]);

    const undone = withLastSetRemoved(start, 'bench-press');
    expect(undone.exercises[0].sets).toEqual([{ reps: 10, weight: 135 }]);

    const empty = withLastSetRemoved(withLastSetRemoved(undone, 'bench-press'), 'bench-press');
    expect(empty.exercises[0].sets).toEqual([]);
  });

  it('does not change the workout it was given', () => {
    const start = workout([workoutExercise({ exerciseId: 'bench-press' })]);

    withSetLogged(start, 'bench-press', 10);

    expect(start.exercises[0].sets).toEqual([]);
  });
});

describe('steppedWeight', () => {
  it('steps by 5 lbs', () => {
    expect(steppedWeight(135, 1)).toBe(140);
    expect(steppedWeight(135, -1)).toBe(130);
    expect(steppedWeight(137.5, 1)).toBe(142.5);
  });

  it('never goes below 0', () => {
    expect(steppedWeight(5, -1)).toBe(0);
    expect(steppedWeight(2.5, -1)).toBe(0);
    expect(steppedWeight(0, -1)).toBe(0);
  });

  it('starts from 0 when there is no weight, and stays at no weight going down', () => {
    expect(steppedWeight(null, 1)).toBe(5);
    expect(steppedWeight(null, -1)).toBeNull();
  });
});

describe('typed values', () => {
  it('reads a typed weight, with a comma as a decimal point, and blank as no weight', () => {
    expect(parseTypedWeight('137.5')).toEqual({ valid: true, weight: 137.5 });
    expect(parseTypedWeight('137,5')).toEqual({ valid: true, weight: 137.5 });
    expect(parseTypedWeight(' 0 ')).toEqual({ valid: true, weight: 0 });
    expect(parseTypedWeight('')).toEqual({ valid: true, weight: null });
  });

  it('rejects a typed weight that is not a number of 0 or more', () => {
    expect(parseTypedWeight('abc')).toEqual({ valid: false });
    expect(parseTypedWeight('-5')).toEqual({ valid: false });
    expect(parseTypedWeight('1.2.3')).toEqual({ valid: false });
  });

  it('reads typed reps only as a whole number of 1 or more', () => {
    expect(parseTypedReps('15')).toBe(15);
    expect(parseTypedReps('0')).toBeNull();
    expect(parseTypedReps('')).toBeNull();
    expect(parseTypedReps('8.5')).toBeNull();
    expect(parseTypedReps('ten')).toBeNull();
  });
});

describe('progress', () => {
  it('counts logged and planned sets, and exercises whose sets reach the plan', () => {
    const current = workout([
      workoutExercise({
        exerciseId: 'bench-press',
        plannedSets: 2,
        sets: [
          { reps: 10, weight: 135 },
          { reps: 10, weight: 135 },
        ],
      }),
      workoutExercise({ exerciseId: 'squat', plannedSets: 3, sets: [{ reps: 5, weight: 225 }] }),
    ]);

    expect(workoutProgress(current)).toEqual({ loggedSets: 3, plannedSets: 5, exercisesDone: 1, exerciseCount: 2 });
  });

  it('opens on the first exercise that is not done, or the first when all are done', () => {
    const doneBench = workoutExercise({ exerciseId: 'bench-press', plannedSets: 1, sets: [{ reps: 10, weight: 135 }] });

    expect(firstUnfinishedExerciseId(workout([doneBench, workoutExercise({ exerciseId: 'squat' })]))).toBe('squat');
    expect(firstUnfinishedExerciseId(workout([doneBench]))).toBe('bench-press');
  });
});

describe('formatting', () => {
  it('writes the plan with a dash for missing reps or weight', () => {
    expect(formatPlan(workoutExercise({ exerciseId: 'bench-press' }))).toBe('Plan: 3 sets · 10 reps · 135 lbs');
    expect(formatPlan(workoutExercise({ exerciseId: 'pull-up', plannedSets: 1, plannedReps: null, plannedWeight: null }))).toBe(
      'Plan: 1 set · — reps · — lbs'
    );
  });

  it('writes logged sets with their weight, or reps only with no weight', () => {
    expect(
      formatSets([
        { reps: 10, weight: 135 },
        { reps: 8, weight: null },
      ])
    ).toBe('10 × 135 lbs, 8 reps');
  });

  it('writes the current weight, or No weight', () => {
    expect(formatWeight(137.5)).toBe('137.5 lbs');
    expect(formatWeight(null)).toBe('No weight');
  });
});
