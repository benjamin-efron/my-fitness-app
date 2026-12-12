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
  cardRepOptions,
  formatSet,
  toFinishedWorkout,
  withCardAdded,
  withCardCompleted,
  withCardReps,
  withCardWeight,
  withSetUndone,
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
    sets: [],
    cards: [],
    ...overrides,
  };
}

function workout(exercises: WorkoutExercise[]): Workout {
  return { dayNumber: 1, startedAt: '2026-01-01T10:00:00.000Z', exercises };
}

describe('startWorkout', () => {
  it("copies the day's plan in the day's order, with one card per planned set at the weekly target's reps and weight", () => {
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
          sets: [],
          cards: [
            { reps: 5, weight: 225 },
            { reps: 5, weight: 225 },
          ],
        },
        {
          exerciseId: 'bench-press',
          name: 'Bench Press',
          plannedSets: 3,
          plannedReps: 10,
          plannedWeight: 135,
          sets: [],
          cards: [
            { reps: 10, weight: 135 },
            { reps: 10, weight: 135 },
            { reps: 10, weight: 135 },
          ],
        },
      ],
    });
  });

  it('leaves out exercises that are not in the exercise database', () => {
    const started = startWorkout(program, 0, exercisesById, '2026-02-01T09:00:00.000Z');

    expect(started.exercises.map((entry) => entry.exerciseId)).not.toContain('retired-lift');
  });

  it('leaves the cards with no reps picked and no weight when the weekly target has none', () => {
    const started = startWorkout(program, 1, exercisesById, '2026-02-01T09:00:00.000Z');

    expect(started.dayNumber).toBe(2);
    expect(started.exercises[0]).toMatchObject({ plannedReps: null, plannedWeight: null });
    expect(started.exercises[0].cards).toEqual(Array.from({ length: 4 }, () => ({ reps: null, weight: null })));
  });

  it('leaves the reps unpicked when the planned reps are not a whole number of 1 or more', () => {
    const odd: Program = { ...program, exercises: program.exercises.map((target) => ({ ...target, reps: target.reps === null ? null : 7.5 })) };

    const started = startWorkout(odd, 0, exercisesById, '2026-02-01T09:00:00.000Z');

    expect(started.exercises[0].cards[0]).toEqual({ reps: null, weight: 225 });
  });

  it('is a copy: changing the program afterwards does not change the workout', () => {
    const changing: Program = JSON.parse(JSON.stringify(program));
    const started = startWorkout(changing, 0, exercisesById, '2026-02-01T09:00:00.000Z');

    changing.exercises[0].weight = 185;
    changing.days[0].exercises[2].sets = 5;

    expect(started.exercises[1]).toMatchObject({ plannedSets: 3, plannedWeight: 135 });
    expect(started.exercises[1].cards).toHaveLength(3);
    expect(started.exercises[1].cards[0]).toEqual({ reps: 10, weight: 135 });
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

  it("adds a card's reps after the five when they are not among them", () => {
    expect(cardRepOptions(10, 15)).toEqual([8, 9, 10, 11, 12, 15]);
    expect(cardRepOptions(10, 3)).toEqual([8, 9, 10, 11, 12, 3]);
  });

  it("adds nothing when the card's reps are among the five or not picked", () => {
    expect(cardRepOptions(10, 9)).toEqual([8, 9, 10, 11, 12]);
    expect(cardRepOptions(10, null)).toEqual([8, 9, 10, 11, 12]);
  });
});

/** Bench Press with three cards at 10 reps and 135 lbs, and nothing logged. */
function benchWithCards(overrides: Partial<WorkoutExercise> = {}): WorkoutExercise {
  return workoutExercise({
    exerciseId: 'bench-press',
    cards: [
      { reps: 10, weight: 135 },
      { reps: 10, weight: 135 },
      { reps: 10, weight: 135 },
    ],
    ...overrides,
  });
}

describe('set cards', () => {
  it('picking reps changes only that card and logs nothing', () => {
    const picked = withCardReps(workout([benchWithCards()]), 'bench-press', 1, 8);

    expect(picked.exercises[0].cards).toEqual([
      { reps: 10, weight: 135 },
      { reps: 8, weight: 135 },
      { reps: 10, weight: 135 },
    ]);
    expect(picked.exercises[0].sets).toEqual([]);
  });

  it("a weight change applies to that card and every card after it, not the ones before", () => {
    const changed = withCardWeight(workout([benchWithCards()]), 'bench-press', 1, 130);

    expect(changed.exercises[0].cards.map((card) => card.weight)).toEqual([135, 130, 130]);
  });

  it('a weight change leaves logged sets alone', () => {
    const start = workout([benchWithCards({ sets: [{ reps: 10, weight: 135 }] })]);

    const changed = withCardWeight(start, 'bench-press', 0, null);

    expect(changed.exercises[0].sets).toEqual([{ reps: 10, weight: 135 }]);
    expect(changed.exercises[0].cards.map((card) => card.weight)).toEqual([null, null, null]);
  });

  it("completing a card logs its reps and weight at the end of the sets and removes the card", () => {
    const start = workout([benchWithCards({ sets: [{ reps: 10, weight: 135 }] })]);

    const completed = withCardCompleted(withCardWeight(withCardReps(start, 'bench-press', 0, 9), 'bench-press', 0, 140), 'bench-press', 0);

    expect(completed.exercises[0].sets).toEqual([
      { reps: 10, weight: 135 },
      { reps: 9, weight: 140 },
    ]);
    expect(completed.exercises[0].cards).toEqual([
      { reps: 10, weight: 140 },
      { reps: 10, weight: 140 },
    ]);
  });

  it('completes cards in any order', () => {
    const completed = withCardCompleted(withCardReps(workout([benchWithCards()]), 'bench-press', 1, 8), 'bench-press', 1);

    expect(completed.exercises[0].sets).toEqual([{ reps: 8, weight: 135 }]);
    expect(completed.exercises[0].cards).toEqual([
      { reps: 10, weight: 135 },
      { reps: 10, weight: 135 },
    ]);
  });

  it('does not complete a card with no reps picked', () => {
    const start = workout([benchWithCards({ cards: [{ reps: null, weight: null }] })]);

    expect(withCardCompleted(start, 'bench-press', 0)).toEqual(start);
  });

  it('undo takes back any set, not only the last, and puts it back as the first card', () => {
    const start = workout([
      benchWithCards({
        sets: [
          { reps: 10, weight: 135 },
          { reps: 8, weight: 140 },
        ],
        cards: [{ reps: 10, weight: 140 }],
      }),
    ]);

    const undone = withSetUndone(start, 'bench-press', 0);

    expect(undone.exercises[0].sets).toEqual([{ reps: 8, weight: 140 }]);
    expect(undone.exercises[0].cards).toEqual([
      { reps: 10, weight: 135 },
      { reps: 10, weight: 140 },
    ]);
  });

  it('Add set copies the last card, then the last logged set, then the plan', () => {
    const withCards = withCardAdded(workout([benchWithCards({ cards: [{ reps: 10, weight: 135 }, { reps: 7, weight: 150 }] })]), 'bench-press');
    expect(withCards.exercises[0].cards[2]).toEqual({ reps: 7, weight: 150 });

    const withSetsOnly = withCardAdded(
      workout([benchWithCards({ cards: [], sets: [{ reps: 8, weight: 140 }] })]),
      'bench-press'
    );
    expect(withSetsOnly.exercises[0].cards).toEqual([{ reps: 8, weight: 140 }]);

    const withNothing = withCardAdded(workout([benchWithCards({ cards: [] })]), 'bench-press');
    expect(withNothing.exercises[0].cards).toEqual([{ reps: 10, weight: 135 }]);
  });

  it('logs past the planned sets', () => {
    let current = workout([benchWithCards({ plannedSets: 1, cards: [{ reps: 10, weight: 135 }] })]);
    current = withCardCompleted(current, 'bench-press', 0);
    current = withCardCompleted(withCardAdded(current, 'bench-press'), 'bench-press', 0);

    expect(current.exercises[0].sets).toHaveLength(2);
    expect(isExerciseDone(current.exercises[0])).toBe(true);
  });

  it('leaves other exercises alone', () => {
    const start = workout([benchWithCards(), benchWithCards({ exerciseId: 'squat' })]);

    const completed = withCardCompleted(start, 'squat', 0);

    expect(completed.exercises[0]).toEqual(start.exercises[0]);
    expect(completed.exercises[1].sets).toEqual([{ reps: 10, weight: 135 }]);
  });

  it('does not change the workout it was given', () => {
    const start = workout([benchWithCards()]);

    withCardCompleted(withCardWeight(withCardReps(start, 'bench-press', 0, 9), 'bench-press', 0, 100), 'bench-press', 0);

    expect(start.exercises[0]).toEqual(benchWithCards());
  });
});

describe('toFinishedWorkout', () => {
  it('stamps the finish time and keeps the logged sets, dropping the cards', () => {
    const start = workout([benchWithCards({ sets: [{ reps: 10, weight: 135 }] })]);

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
          sets: [{ reps: 10, weight: 135 }],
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

  it('writes one set with its weight, or reps only with no weight', () => {
    expect(formatSet({ reps: 10, weight: 135 })).toBe('10 × 135 lbs');
    expect(formatSet({ reps: 8, weight: null })).toBe('8 reps');
  });

  it('writes the current weight, or No weight', () => {
    expect(formatWeight(137.5)).toBe('137.5 lbs');
    expect(formatWeight(null)).toBe('No weight');
  });
});
