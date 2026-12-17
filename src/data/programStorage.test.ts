import AsyncStorage from '@react-native-async-storage/async-storage';
import { saveProgram, getProgram } from './programStorage';
import type { Program } from './programStorage';

// jest.mock calls are hoisted above imports by the babel-jest transform,
// so this runs before `./programStorage` (and its AsyncStorage import)
// is evaluated despite the source-order position here.
jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock')
);

const program: Program = {
  exercises: [
    {
      exerciseId: 'barbell-bench-press',
      weeklySets: 12,
      reps: 8,
      weight: 135,
      restSeconds: 90,
    },
  ],
  days: [{ exercises: [{ exerciseId: 'barbell-bench-press', sets: 6 }] }, { exercises: [{ exerciseId: 'barbell-bench-press', sets: 6 }] }],
  warmupExerciseIds: ['bodyweight_squats'],
  updatedAt: '2020-01-01T00:00:00.000Z',
};

afterEach(async () => {
  await AsyncStorage.clear();
  jest.restoreAllMocks();
});

describe('saveProgram / getProgram', () => {
  it('round-trips a program with a non-empty exercises list', async () => {
    await saveProgram(program);

    const stored = await getProgram();

    expect(stored?.exercises).toEqual(program.exercises);
    expect(stored?.days).toEqual(program.days);
    expect(stored?.warmupExerciseIds).toEqual(['bodyweight_squats']);
  });

  it('stamps updatedAt with the current time on save, ignoring any caller-supplied value', async () => {
    jest.useFakeTimers().setSystemTime(new Date('2024-06-15T12:00:00.000Z'));

    await saveProgram(program);
    const stored = await getProgram();

    expect(stored?.updatedAt).toBe('2024-06-15T12:00:00.000Z');

    jest.useRealTimers();
  });

  it('returns null when no program has been saved yet', async () => {
    expect(await getProgram()).toBeNull();
  });

  it('overwrites the previous program outright on a second save (no history)', async () => {
    await saveProgram(program);
    await saveProgram({
      ...program,
      exercises: [],
      warmupExerciseIds: [],
    });

    const stored = await getProgram();

    expect(stored?.exercises).toEqual([]);
    expect(stored?.warmupExerciseIds).toEqual([]);
  });

  it('drops a repeated exercise from a stored program, keeping the first entry and the order', async () => {
    await AsyncStorage.setItem(
      'program',
      JSON.stringify({
        exercises: [
          { exerciseId: 'squat', weeklySets: 6, reps: 5, weight: 225, restSeconds: 120 },
          { exerciseId: 'bench', weeklySets: 4, reps: 8, weight: 135, restSeconds: 90 },
          { exerciseId: 'squat', weeklySets: 2, reps: 10, weight: 135, restSeconds: 60 },
        ],
        warmupExerciseIds: [],
        updatedAt: '2020-01-01T00:00:00.000Z',
      })
    );

    const stored = await getProgram();

    expect(stored?.exercises.map((target) => target.exerciseId)).toEqual(['squat', 'bench']);
    expect(stored?.exercises[0].weeklySets).toBe(6);
  });

  it('reads a program saved before there were days as having no days', async () => {
    await AsyncStorage.setItem(
      'program',
      JSON.stringify({
        exercises: [{ exerciseId: 'bench', weeklySets: 4, reps: 8, weight: 135, restSeconds: 90 }],
        warmupExerciseIds: [],
        updatedAt: '2020-01-01T00:00:00.000Z',
      })
    );

    const stored = await getProgram();

    expect(stored?.days).toEqual([]);
  });

  it('keeps at most seven days', async () => {
    await AsyncStorage.setItem(
      'program',
      JSON.stringify({
        exercises: [],
        days: Array.from({ length: 9 }, () => ({ exercises: [] })),
        warmupExerciseIds: [],
        updatedAt: '2020-01-01T00:00:00.000Z',
      })
    );

    expect((await getProgram())?.days).toHaveLength(7);
  });

  it("drops day entries that don't fit instead of failing", async () => {
    await AsyncStorage.setItem(
      'program',
      JSON.stringify({
        exercises: [
          { exerciseId: 'bench', weeklySets: 4, reps: 8, weight: 135, restSeconds: 90 },
          { exerciseId: 'squat', weeklySets: 4, reps: 5, weight: 225, restSeconds: 120 },
        ],
        days: [
          {
            exercises: [
              { exerciseId: 'bench', sets: 2 },
              { exerciseId: 'bench', sets: 5 }, // same exercise twice on one day
              { exerciseId: 'deadlift', sets: 3 }, // not in the weekly targets
              { exerciseId: 'squat', sets: 0 }, // not a positive number of sets
              { exerciseId: 'squat', sets: 'three' },
              { exerciseId: 'squat', sets: 1.5 }, // not a whole number
            ],
          },
          { exercises: 'not a list' },
          null,
          { exercises: [{ exerciseId: 'squat', sets: 4 }] },
        ],
        warmupExerciseIds: [],
        updatedAt: '2020-01-01T00:00:00.000Z',
      })
    );

    const stored = await getProgram();

    expect(stored?.days).toEqual([
      { exercises: [{ exerciseId: 'bench', sets: 2 }] },
      { exercises: [] },
      { exercises: [] },
      { exercises: [{ exerciseId: 'squat', sets: 4 }] },
    ]);
  });

  it('reads a damaged program as none, so a new one can be started', async () => {
    for (const damaged of ['{not json', 'null', '"text"']) {
      await AsyncStorage.setItem('program', damaged);
      expect(await getProgram()).toBeNull();
    }
  });

  it('reads a program with no list of warmups as having none', async () => {
    await AsyncStorage.setItem('program', JSON.stringify({ exercises: [], days: [] }));

    expect((await getProgram())?.warmupExerciseIds).toEqual([]);
  });
});
