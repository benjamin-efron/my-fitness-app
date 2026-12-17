import type { Exercise } from './exercises';
import type { Program } from './programStorage';
import {
  firstUnfinishedExerciseId,
  formatPlan,
  formatSet,
  formatSets,
  formatWeight,
  loggedSets,
  nextExerciseId,
  nextSetIndex,
  parseTypedReps,
  parseTypedWeight,
  repOptions,
  setRepOptions,
  startWorkout,
  steppedWeight,
  toFinishedWorkout,
  withExercise,
  withReps,
  withSetAdded,
  withSetCompleted,
  withSetTakenBack,
  withWeight,
  workoutProgress,
} from './workout';
import type { Workout, WorkoutExercise, WorkoutSet } from './workout';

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
    sets: [],
    ...overrides,
  };
}

function workout(exercises: WorkoutExercise[]): Workout {
  return { dayNumber: 1, startedAt: '2026-01-01T10:00:00.000Z', exercises };
}

describe('startWorkout', () => {
  it("copies the day's plan in the day's order, with one set to do per planned set at the weekly target's reps and weight", () => {
    const started = startWorkout(program, 0, exercisesById, '2026-02-01T09:00:00.000Z');

    expect(started).toEqual({
      dayNumber: 1,
      startedAt: '2026-02-01T09:00:00.000Z',
      exercises: [
        {
          exerciseId: 'squat',
          name: 'Squat',
          plannedSets: 2,
          plannedReps: 5,
          plannedWeight: 225,
          sets: [set(5, 225), set(5, 225)],
        },
        {
          exerciseId: 'bench-press',
          name: 'Bench Press',
          plannedSets: 3,
          plannedReps: 10,
          plannedWeight: 135,
          sets: [set(10, 135), set(10, 135), set(10, 135)],
        },
      ],
    });
  });

  it('leaves out exercises that are not in the exercise database', () => {
    const started = startWorkout(program, 0, exercisesById, '2026-02-01T09:00:00.000Z');

    expect(started.exercises.map((entry) => entry.exerciseId)).not.toContain('retired-lift');
  });

  it('leaves the sets with no reps picked and no weight when the weekly target has none', () => {
    const started = startWorkout(program, 1, exercisesById, '2026-02-01T09:00:00.000Z');

    expect(started.dayNumber).toBe(2);
    expect(started.exercises[0]).toMatchObject({ plannedReps: null, plannedWeight: null });
    expect(started.exercises[0].sets).toEqual([set(null, null), set(null, null), set(null, null), set(null, null)]);
  });

  it('leaves the reps unpicked when the planned reps are not a whole number of 1 or more', () => {
    const odd: Program = { ...program, exercises: program.exercises.map((target) => ({ ...target, reps: target.reps === null ? null : 7.5 })) };

    const started = startWorkout(odd, 0, exercisesById, '2026-02-01T09:00:00.000Z');

    expect(started.exercises[0].sets[0]).toEqual(set(null, 225));
  });

  it('is a copy: changing the program afterwards does not change the workout', () => {
    const changing: Program = JSON.parse(JSON.stringify(program));
    const started = startWorkout(changing, 0, exercisesById, '2026-02-01T09:00:00.000Z');

    changing.exercises[0].weight = 185;
    changing.days[0].exercises[2].sets = 5;

    expect(started.exercises[1]).toMatchObject({ plannedSets: 3, plannedWeight: 135 });
    expect(started.exercises[1].sets).toHaveLength(3);
    expect(started.exercises[1].sets[0]).toEqual(set(10, 135));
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

  it("adds a set's reps after the five when they are not among them", () => {
    expect(setRepOptions(10, 15)).toEqual([8, 9, 10, 11, 12, 15]);
    expect(setRepOptions(10, 3)).toEqual([8, 9, 10, 11, 12, 3]);
  });

  it("adds nothing when the set's reps are among the five or not picked", () => {
    expect(setRepOptions(10, 9)).toEqual([8, 9, 10, 11, 12]);
    expect(setRepOptions(10, null)).toEqual([8, 9, 10, 11, 12]);
  });
});

function set(reps: number | null, weight: number | null, done = false): WorkoutSet {
  return { reps, weight, done };
}

/** Bench Press planned at 3 sets of 10 at 135 lbs, with nothing logged unless `sets` says so. */
function bench(sets: WorkoutSet[] = [set(10, 135), set(10, 135), set(10, 135)]): WorkoutExercise {
  return workoutExercise({ exerciseId: 'bench-press', sets });
}

describe("an exercise's sets", () => {
  it('changing reps changes only that set and logs nothing', () => {
    expect(withReps(bench(), 1, 8).sets).toEqual([set(10, 135), set(8, 135), set(10, 135)]);
  });

  it('a new weight applies to that set and the later ones still to do, not to earlier or logged ones', () => {
    const start = bench([set(10, 135), set(10, 135), set(10, 135, true), set(10, 135)]);

    expect(withWeight(start, 1, 130).sets).toEqual([set(10, 135), set(10, 130), set(10, 135, true), set(10, 130)]);
  });

  it('completing a set logs it where it is, at its reps and weight', () => {
    const completed = withSetCompleted(withReps(bench(), 2, 8), 2);

    expect(completed.sets).toEqual([set(10, 135), set(10, 135), set(8, 135, true)]);
    expect(loggedSets(completed)).toEqual([{ reps: 8, weight: 135 }]);
  });

  it('does not complete a set with no reps', () => {
    const start = bench([set(null, null)]);

    expect(withSetCompleted(start, 0)).toEqual(start);
  });

  it('correcting a logged set changes only that set', () => {
    const start = bench([set(9, 135, true), set(9, 135, true), set(9, 135)]);

    expect(withReps(start, 0, 10).sets).toEqual([set(10, 135, true), set(9, 135, true), set(9, 135)]);
    expect(withWeight(start, 0, 125).sets).toEqual([set(9, 125, true), set(9, 135, true), set(9, 135)]);
  });

  it('taking back a set keeps its place, reps and weight, and leaves the others logged', () => {
    const start = bench([set(10, 135, true), set(8, 140, true), set(10, 140)]);

    expect(withSetTakenBack(start, 0).sets).toEqual([set(10, 135), set(8, 140, true), set(10, 140)]);
  });

  it('an added set copies the last one still to do, or the last one logged when none are left', () => {
    expect(withSetAdded(bench([set(10, 135), set(7, 150), set(8, 140, true)])).sets[3]).toEqual(set(7, 150));
    expect(withSetAdded(bench([set(10, 135, true), set(8, 140, true)])).sets[2]).toEqual(set(8, 140));
  });

  it('the next set is the first still to do, or none', () => {
    expect(nextSetIndex(bench([set(10, 135, true), set(10, 135), set(10, 135, true)]))).toBe(1);
    expect(nextSetIndex(bench([set(10, 135, true)]))).toBeNull();
  });

  it('does not change the exercise it was given', () => {
    const start = bench();

    withSetAdded(withSetCompleted(withWeight(withReps(start, 0, 9), 0, 100), 0));

    expect(start).toEqual(bench());
  });
});

describe('withExercise', () => {
  it('replaces that exercise and leaves the others alone', () => {
    const squat = workoutExercise({ exerciseId: 'squat' });
    const changed = withSetCompleted(bench(), 0);

    expect(withExercise(workout([bench(), squat]), changed).exercises).toEqual([changed, squat]);
  });
});

describe('toFinishedWorkout', () => {
  it('stamps the finish time and keeps only the logged sets, in their order', () => {
    const start = workout([bench([set(10, 135, true), set(10, 135), set(8, 130, true)])]);

    expect(toFinishedWorkout(start, '2026-01-01T11:00:00.000Z')).toEqual({
      dayNumber: 1,
      startedAt: '2026-01-01T10:00:00.000Z',
      finishedAt: '2026-01-01T11:00:00.000Z',
      exercises: [
        {
          exerciseId: 'bench-press',
          name: 'bench-press',
          plannedSets: 3,
          plannedReps: 10,
          plannedWeight: 135,
          sets: [
            { reps: 10, weight: 135 },
            { reps: 8, weight: 130 },
          ],
        },
      ],
    });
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
  const done = (exerciseId: string) => workoutExercise({ exerciseId, plannedSets: 1, sets: [set(10, 135, true)] });
  const toDo = (exerciseId: string) => workoutExercise({ exerciseId, plannedSets: 1, sets: [set(10, 135)] });

  it('counts logged and planned sets, and exercises whose logged sets reach the plan', () => {
    const current = workout([
      workoutExercise({ exerciseId: 'bench-press', plannedSets: 2, sets: [set(10, 135, true), set(10, 135, true), set(10, 135)] }),
      workoutExercise({ exerciseId: 'squat', plannedSets: 3, sets: [set(5, 225, true), set(5, 225), set(5, 225)] }),
    ]);

    expect(workoutProgress(current)).toEqual({ loggedSets: 3, plannedSets: 5, exercisesDone: 1, exerciseCount: 2 });
  });

  it('opens on the first exercise that is not done, or the first when all are done', () => {
    expect(firstUnfinishedExerciseId(workout([done('bench-press'), toDo('squat')]))).toBe('squat');
    expect(firstUnfinishedExerciseId(workout([done('bench-press')]))).toBe('bench-press');
  });

  it('leads to the next exercise that is not done, in order', () => {
    expect(nextExerciseId(workout([done('a'), done('b'), toDo('c'), toDo('d')]), 'a')).toBe('c');
  });

  it('comes back round to exercises that were skipped', () => {
    expect(nextExerciseId(workout([done('a'), toDo('b'), done('c')]), 'c')).toBe('b');
  });

  it('leads nowhere once every exercise is done', () => {
    expect(nextExerciseId(workout([done('a'), done('b')]), 'b')).toBeNull();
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

  it('writes one set with its weight, or reps only with no weight', () => {
    expect(formatSet({ reps: 10, weight: 135 })).toBe('10 × 135 lbs');
    expect(formatSet({ reps: 8, weight: null })).toBe('8 reps');
    expect(formatSet({ reps: null, weight: null })).toBe('— reps');
    expect(formatSet({ reps: null, weight: 20 })).toBe('— × 20 lbs');
  });

  it('writes the current weight, or No weight', () => {
    expect(formatWeight(137.5)).toBe('137.5 lbs');
    expect(formatWeight(null)).toBe('No weight');
  });
});
