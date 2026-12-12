import AsyncStorage from '@react-native-async-storage/async-storage';

import { getProgram, saveProgram } from './programStorage';
import type { Program } from './programStorage';
import { toFinishedWorkout } from './workout';
import type { Workout } from './workout';
import {
  clearFinishedWorkouts,
  discardCurrentWorkout,
  finishWorkout,
  getCurrentWorkout,
  getFinishedWorkouts,
  saveCurrentWorkout,
} from './workoutStorage';

// jest.mock calls are hoisted above imports by the babel-jest transform,
// so this runs before `./workoutStorage` (and its AsyncStorage import)
// is evaluated despite the source-order position here.
jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock')
);

/** Makes the next `setItem` write only after a short real delay. */
function slowNextSetItem() {
  // The storage mock's setItem is already a jest.fn, so this wraps its own
  // implementation for one call.
  const setItem = jest.mocked(AsyncStorage.setItem);
  const realSetItem = setItem.getMockImplementation();
  if (!realSetItem) {
    throw new Error('The AsyncStorage mock has no setItem implementation');
  }
  setItem.mockImplementationOnce(async (key, value) => {
    await new Promise((resolve) => setTimeout(resolve, 20));
    return realSetItem(key, value);
  });
}

const workout: Workout = {
  dayNumber: 1,
  startedAt: '2026-02-01T09:00:00.000Z',
  exercises: [
    {
      exerciseId: 'bench-press',
      name: 'Bench Press',
      plannedSets: 3,
      plannedReps: 10,
      plannedWeight: 135,
      sets: [
        { reps: 10, weight: 135 },
        { reps: 9, weight: 135 },
      ],
      cards: [{ reps: 8, weight: 140 }],
    },
    {
      exerciseId: 'pull-up',
      name: 'Pull-Up',
      plannedSets: 4,
      plannedReps: null,
      plannedWeight: null,
      sets: [{ reps: 8, weight: null }],
      cards: [
        { reps: null, weight: null },
        { reps: 6, weight: null },
        { reps: 6, weight: 10 },
      ],
    },
  ],
};

const program: Program = {
  exercises: [{ exerciseId: 'bench-press', weeklySets: 6, reps: 10, weight: 135, restSeconds: 90 }],
  days: [{ exercises: [{ exerciseId: 'bench-press', sets: 3 }] }],
  warmupExerciseIds: [],
  updatedAt: '2026-01-01T00:00:00.000Z',
};

afterEach(async () => {
  // Lets a slowed write finish before storage is wiped.
  await getCurrentWorkout();
  await AsyncStorage.clear();
  jest.useRealTimers();
});

describe('unfinished workout', () => {
  it('round-trips a saved unfinished workout', async () => {
    await saveCurrentWorkout(workout);

    expect(await getCurrentWorkout()).toEqual(workout);
  });

  it('reads as none when nothing is saved', async () => {
    expect(await getCurrentWorkout()).toBeNull();
  });

  it('reads as none, rather than throwing, when the saved text is not JSON', async () => {
    await AsyncStorage.setItem('currentWorkout', '{not json');

    expect(await getCurrentWorkout()).toBeNull();
  });

  it("reads as none when an exercise's sets are not a list", async () => {
    await AsyncStorage.setItem(
      'currentWorkout',
      JSON.stringify({ ...workout, exercises: [{ ...workout.exercises[0], sets: 'three' }] })
    );

    expect(await getCurrentWorkout()).toBeNull();
  });

  it('reads as none when a logged set has reps that are not a whole number above 0', async () => {
    await AsyncStorage.setItem(
      'currentWorkout',
      JSON.stringify({ ...workout, exercises: [{ ...workout.exercises[0], sets: [{ reps: 0, weight: 135 }] }] })
    );

    expect(await getCurrentWorkout()).toBeNull();
  });

  it("reads as none when an exercise's set cards are not a list", async () => {
    await AsyncStorage.setItem(
      'currentWorkout',
      JSON.stringify({ ...workout, exercises: [{ ...workout.exercises[0], cards: 'two' }] })
    );

    expect(await getCurrentWorkout()).toBeNull();
  });

  it('reads as none when a set card has reps that are not a whole number above 0 or null', async () => {
    await AsyncStorage.setItem(
      'currentWorkout',
      JSON.stringify({ ...workout, exercises: [{ ...workout.exercises[0], cards: [{ reps: 2.5, weight: 135 }] }] })
    );

    expect(await getCurrentWorkout()).toBeNull();
  });

  it('rebuilds set cards for a workout saved before they existed, at the planned reps and its saved weight', async () => {
    const { cards: _cards, ...bench } = workout.exercises[0];
    const { cards: _pullUpCards, ...pullUp } = workout.exercises[1];
    await AsyncStorage.setItem(
      'currentWorkout',
      JSON.stringify({ ...workout, exercises: [{ ...bench, weight: 140 }, { ...pullUp, weight: null }] })
    );

    const read = await getCurrentWorkout();

    expect(read?.exercises[0].sets).toEqual(bench.sets);
    expect(read?.exercises[0].cards).toEqual([{ reps: 10, weight: 140 }]);
    expect(read?.exercises[1].cards).toEqual(Array.from({ length: 3 }, () => ({ reps: null, weight: null })));
    expect(read?.exercises[0]).not.toHaveProperty('weight');
  });

  it('rebuilds set cards at the planned weight when an old save has no weight field, and none once the plan is met', async () => {
    const { cards: _cards, ...bench } = workout.exercises[0];
    await AsyncStorage.setItem(
      'currentWorkout',
      JSON.stringify({
        ...workout,
        exercises: [bench, { ...bench, exerciseId: 'squat', plannedSets: 1 }],
      })
    );

    const read = await getCurrentWorkout();

    expect(read?.exercises[0].cards).toEqual([{ reps: 10, weight: 135 }]);
    expect(read?.exercises[1].cards).toEqual([]);
  });

  it('reads as none when the workout has no exercises', async () => {
    await AsyncStorage.setItem('currentWorkout', JSON.stringify({ ...workout, exercises: [] }));

    expect(await getCurrentWorkout()).toBeNull();
  });

  it('is gone after discarding it', async () => {
    await saveCurrentWorkout(workout);

    await discardCurrentWorkout();

    expect(await getCurrentWorkout()).toBeNull();
    expect(await getFinishedWorkouts()).toEqual([]);
  });

  it('applies saves in the order they were made, even when nobody waits for them', async () => {
    const first = { ...workout, dayNumber: 1 };
    const second = { ...workout, dayNumber: 2 };

    // The first write is slow, so without the queue the second would land
    // first and then be overwritten.
    slowNextSetItem();
    saveCurrentWorkout(first);
    saveCurrentWorkout(second);

    expect((await getCurrentWorkout())?.dayNumber).toBe(2);
  });

  it('a discard made after a save that nobody waited for still wins', async () => {
    // The save's write is slow, so without the queue the discard would run
    // first and the save would bring the workout back.
    slowNextSetItem();
    saveCurrentWorkout(workout);
    await discardCurrentWorkout();

    expect(await getCurrentWorkout()).toBeNull();
  });
});

describe('finished workouts', () => {
  it('reads as an empty list when nothing is finished', async () => {
    expect(await getFinishedWorkouts()).toEqual([]);
  });

  it('appends a finished workout stamped with the time it finished, and clears the unfinished one', async () => {
    jest.useFakeTimers().setSystemTime(new Date('2026-02-01T10:00:00.000Z'));
    await saveCurrentWorkout(workout);
    const first = await finishWorkout(workout);

    jest.setSystemTime(new Date('2026-02-03T10:00:00.000Z'));
    const second = await finishWorkout({ ...workout, dayNumber: 2, startedAt: '2026-02-03T09:00:00.000Z' });

    expect(first.finishedAt).toBe('2026-02-01T10:00:00.000Z');
    expect(second.finishedAt).toBe('2026-02-03T10:00:00.000Z');
    expect(await getFinishedWorkouts()).toEqual([first, second]);
    expect((await getFinishedWorkouts()).map((entry) => entry.dayNumber)).toEqual([1, 2]);
    expect(await getCurrentWorkout()).toBeNull();
  });

  it('drops the set cards, keeping only what was logged', async () => {
    const finished = await finishWorkout(workout);

    expect(finished.exercises[0]).not.toHaveProperty('cards');
    expect(finished.exercises[0].sets).toEqual(workout.exercises[0].sets);
    expect((await getFinishedWorkouts())[0].exercises[1]).toEqual({
      exerciseId: 'pull-up',
      name: 'Pull-Up',
      plannedSets: 4,
      plannedReps: null,
      plannedWeight: null,
      sets: [{ reps: 8, weight: null }],
    });
  });

  it('reads finished workouts saved by the old version, ignoring their weight field', async () => {
    const { cards: _cards, ...bench } = workout.exercises[0];
    const old = { dayNumber: 1, startedAt: workout.startedAt, finishedAt: '2026-01-20T10:00:00.000Z', exercises: [{ ...bench, weight: 135 }] };
    await AsyncStorage.setItem('workouts', JSON.stringify([old]));

    expect(await getFinishedWorkouts()).toEqual([{ ...old, exercises: [bench] }]);
  });

  it('keeps the plan it was finished with when the program is saved again afterwards', async () => {
    await saveProgram(program);
    await finishWorkout(workout);

    await saveProgram({ ...program, exercises: [{ ...program.exercises[0], weight: 185, reps: 6 }] });

    expect((await getProgram())?.exercises[0].weight).toBe(185);
    const [saved] = await getFinishedWorkouts();
    expect(saved.exercises[0]).toMatchObject({ plannedWeight: 135, plannedReps: 10 });
    expect(saved.exercises[0].sets).toEqual([
      { reps: 10, weight: 135 },
      { reps: 9, weight: 135 },
    ]);
  });

  it('drops entries that do not fit, keeps the rest, and keeps them when finishing another', async () => {
    const valid = toFinishedWorkout(workout, '2026-01-20T10:00:00.000Z');
    await AsyncStorage.setItem('workouts', JSON.stringify([valid, { ...workout }]));

    expect(await getFinishedWorkouts()).toEqual([valid]);

    const added = await finishWorkout(workout);

    expect(await getFinishedWorkouts()).toEqual([valid, added]);
  });

  it('reads a list that is not a list as empty', async () => {
    await AsyncStorage.setItem('workouts', JSON.stringify({ ...workout, finishedAt: '2026-01-20T10:00:00.000Z' }));

    expect(await getFinishedWorkouts()).toEqual([]);
  });

  it('reads text that is not JSON as an empty list', async () => {
    await AsyncStorage.setItem('workouts', 'oops');

    expect(await getFinishedWorkouts()).toEqual([]);
  });

  it('clears every finished workout and leaves the unfinished one', async () => {
    await finishWorkout(workout);
    await saveCurrentWorkout(workout);

    await clearFinishedWorkouts();

    expect(await getFinishedWorkouts()).toEqual([]);
    expect(await AsyncStorage.getItem('workouts')).toBeNull();
    expect(await getCurrentWorkout()).toEqual(workout);
  });
});
