import { SQLiteDatabase } from 'expo-sqlite';

import { deleteEverything } from './database';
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
import { failStatements, makeOutdated, rowsOf, runSql } from '@/testing/database';
import { saveData } from '@/testing/savedData';

/** Makes the next save start only after a short real delay. */
function slowNextSave() {
  const transaction = SQLiteDatabase.prototype.withTransactionAsync;
  jest
    .spyOn(SQLiteDatabase.prototype, 'withTransactionAsync')
    .mockImplementationOnce(async function (this: SQLiteDatabase, task) {
      await new Promise((resolve) => setTimeout(resolve, 20));
      return transaction.call(this, task);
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
        { reps: 10, weight: 135, done: true },
        { reps: 8, weight: 140, done: false },
        { reps: 9, weight: 135, done: true },
      ],
    },
    {
      exerciseId: 'pull-up',
      name: 'Pull-Up',
      plannedSets: 4,
      plannedReps: null,
      plannedWeight: null,
      sets: [
        { reps: 8, weight: null, done: true },
        { reps: null, weight: null, done: false },
        { reps: 6, weight: null, done: false },
        { reps: 6, weight: 10, done: false },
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
  jest.restoreAllMocks();
  jest.useRealTimers();
  await deleteEverything();
});

describe('unfinished workout', () => {
  it('round-trips a saved unfinished workout', async () => {
    await saveCurrentWorkout(workout);

    expect(await getCurrentWorkout()).toEqual(workout);
  });

  it('reads as none when nothing is saved', async () => {
    expect(await getCurrentWorkout()).toBeNull();
  });

  it.each([
    ["a set's reps are not a whole number above 0", 'UPDATE workout_set SET reps = 0 WHERE position = 1'],
    ["a set's weight is not a number", "UPDATE workout_set SET weight = 'heavy' WHERE position = 1"],
    ['a set has no reps though it is logged', 'UPDATE workout_set SET reps = NULL WHERE position = 0'],
    ['an exercise has fewer sets than planned', 'DELETE FROM workout_set WHERE exercise_position = 0 AND position = 2'],
    ["an exercise's name is not text", "UPDATE workout_exercise SET name = x'00' WHERE position = 1"],
    ['its day is not a number', "UPDATE workout SET day_number = 'monday'"],
    ['its start is not text', "UPDATE workout SET started_at = x'00'"],
  ])('reads as none when %s, and can be replaced', async (_what, damage) => {
    await saveCurrentWorkout(workout);
    await runSql(damage);

    expect(await getCurrentWorkout()).toBeNull();

    await saveCurrentWorkout(workout);
    expect(await getCurrentWorkout()).toEqual(workout);
  });

  it('reads as none when the workout has no exercises', async () => {
    await saveCurrentWorkout({ ...workout, exercises: [] });

    expect(await getCurrentWorkout()).toBeNull();
  });

  it('saving the unfinished workout again replaces its sets, and leaves finished ones alone', async () => {
    const finished = await finishWorkout(workout);
    await saveCurrentWorkout(workout);
    const [bench, pullUp] = workout.exercises;
    const next = { ...workout, exercises: [{ ...bench, sets: bench.sets.map((set) => ({ ...set, reps: 5 })) }, pullUp] };

    await saveCurrentWorkout(next);

    expect(await getCurrentWorkout()).toEqual(next);
    expect(await getFinishedWorkouts()).toEqual([finished]);
    expect(await rowsOf('workout')).toHaveLength(2);
  });

  it('keeps the last save when a new one fails partway', async () => {
    await saveCurrentWorkout(workout);
    failStatements('INSERT INTO workout_set');

    await expect(saveCurrentWorkout({ ...workout, dayNumber: 2 })).rejects.toThrow('disk full');

    expect(await getCurrentWorkout()).toEqual(workout);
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
    slowNextSave();
    saveCurrentWorkout(first);
    saveCurrentWorkout(second);

    expect((await getCurrentWorkout())?.dayNumber).toBe(2);
  });

  it('a discard made after a save that nobody waited for still wins', async () => {
    // The save's write is slow, so without the queue the discard would run
    // first and the save would bring the workout back.
    slowNextSave();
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

  it('keeps only the logged sets, in their order', async () => {
    const finished = await finishWorkout(workout);

    expect(finished.exercises[0].sets).toEqual([
      { reps: 10, weight: 135 },
      { reps: 9, weight: 135 },
    ]);
    expect((await getFinishedWorkouts())[0].exercises[1]).toEqual({
      exerciseId: 'pull-up',
      name: 'Pull-Up',
      plannedSets: 4,
      plannedReps: null,
      plannedWeight: null,
      sets: [{ reps: 8, weight: null }],
    });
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

  it('keeps the workout unfinished, with every set, when finishing fails partway', async () => {
    const earlier = await finishWorkout(workout);
    await saveCurrentWorkout(workout);
    failStatements('INSERT INTO workout_set');

    await expect(finishWorkout(workout)).rejects.toThrow('disk full');

    expect(await getCurrentWorkout()).toEqual(workout);
    expect(await getFinishedWorkouts()).toEqual([earlier]);
  });

  it('keeps an exercise with no logged sets in a finished workout', async () => {
    const [bench, pullUp] = workout.exercises;
    const skipped = { ...pullUp, sets: pullUp.sets.map((set) => ({ ...set, done: false })) };

    await finishWorkout({ ...workout, exercises: [skipped, bench] });

    const [saved] = await getFinishedWorkouts();
    expect(saved.exercises.map(({ exerciseId, sets }) => [exerciseId, sets.length])).toEqual([
      ['pull-up', 0],
      ['bench-press', 2],
    ]);
  });

  it('lists finished workouts oldest first', async () => {
    const on = (finishedAt: string) => toFinishedWorkout(workout, finishedAt);
    const [first, second, third] = ['2026-01-20', '2026-01-22', '2026-01-24'].map((day) => on(`${day}T10:00:00.000Z`));

    await saveData({ workouts: [second, third, first] });

    expect(await getFinishedWorkouts()).toEqual([first, second, third]);
  });

  it.each([
    ['a set', "UPDATE workout_set SET reps = 'ten' WHERE workout_id = 1 AND position = 0"],
    ['a set that was never logged', 'UPDATE workout_set SET done = 0 WHERE workout_id = 1 AND position = 0'],
    ['an exercise', "UPDATE workout_exercise SET planned_sets = 'three' WHERE workout_id = 1 AND position = 0"],
    ['its finish time', "UPDATE workout SET finished_at = x'00' WHERE id = 1"],
  ])("leaves out only the finished workout that's damaged, by %s, and keeps the rest when finishing another", async (_what, damage) => {
    const damaged = toFinishedWorkout(workout, '2026-01-20T10:00:00.000Z');
    const valid = toFinishedWorkout(workout, '2026-01-22T10:00:00.000Z');
    await saveData({ workouts: [damaged, valid] });
    await runSql(damage);

    expect(await getFinishedWorkouts()).toEqual([valid]);

    const added = await finishWorkout(workout);
    expect(await getFinishedWorkouts()).toEqual([valid, added]);
  });

  it('clears every finished workout and leaves the unfinished one', async () => {
    await finishWorkout(workout);
    await saveCurrentWorkout(workout);

    await clearFinishedWorkouts();

    expect(await getFinishedWorkouts()).toEqual([]);
    expect(await rowsOf('workout')).toHaveLength(1);
    expect(await getCurrentWorkout()).toEqual(workout);
  });
});

describe('workouts that cannot be read at all', () => {
  it.each([
    ['workout', 'finished_at'],
    ['workout', 'started_at'],
    ['workout_exercise', 'planned_weight'],
    ['workout_set', 'weight'],
  ])('reads as none when its tables are from an older version: %s without %s', async (table, column) => {
    await finishWorkout(workout);
    await saveCurrentWorkout(workout);
    await makeOutdated(table, column);

    expect(await getCurrentWorkout()).toBeNull();
    expect(await getFinishedWorkouts()).toEqual([]);
  });

  it('throws when storage fails', async () => {
    await finishWorkout(workout);
    await saveCurrentWorkout(workout);
    const reading = jest.spyOn(SQLiteDatabase.prototype, 'getAllAsync').mockRejectedValue(new Error('disk error'));

    await expect(getCurrentWorkout()).rejects.toThrow('disk error');
    await expect(getFinishedWorkouts()).rejects.toThrow('disk error');

    reading.mockRestore();
    expect(await getCurrentWorkout()).toEqual(workout);
  });
});
