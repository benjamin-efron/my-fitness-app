import { dropEveryTable, withDatabase } from './database';
import { getProgram, saveProgram } from './programStorage';
import type { Program } from './programStorage';
import type { Workout } from './workout';
import {
  clearFinishedWorkouts,
  discardCurrentWorkout,
  finishWorkout,
  getCurrentWorkout,
  getFinishedWorkouts,
  saveCurrentWorkout,
} from './workoutStorage';

/** Makes the next write to the database land only after a short real delay. */
async function slowNextWrite() {
  const db = await withDatabase(async (opened) => opened);
  const runAsync = db.runAsync.bind(db);
  jest.spyOn(db, 'runAsync').mockImplementationOnce(async (...args: Parameters<typeof runAsync>) => {
    await new Promise((resolve) => setTimeout(resolve, 20));
    return runAsync(...args);
  });
}

/** Runs raw SQL, for workouts the app would never save itself. */
function sql(source: string) {
  return withDatabase((db) => db.execAsync(source));
}

/** Saves the unfinished workout, then changes one of its rows with raw SQL. */
async function saveDamaged(change: string) {
  await saveCurrentWorkout(workout);
  await sql(change);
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
  // Lets a slowed write finish before storage is wiped.
  await getCurrentWorkout();
  await withDatabase(dropEveryTable);
  jest.restoreAllMocks();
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

  it('keeps one unfinished workout when it is saved again', async () => {
    await saveCurrentWorkout(workout);
    const changed = { ...workout, exercises: [workout.exercises[1]] };
    await saveCurrentWorkout(changed);

    expect(await getCurrentWorkout()).toEqual(changed);
    expect(await withDatabase((db) => db.getAllAsync('SELECT id FROM workout'))).toHaveLength(1);
  });

  it('reads as none, rather than throwing, when the workout table has an older shape', async () => {
    await sql(
      `DROP TABLE workout_set; DROP TABLE workout_exercise; DROP TABLE workout;
      CREATE TABLE workout (data TEXT); INSERT INTO workout VALUES ('{}')`
    );

    expect(await getCurrentWorkout()).toBeNull();
    expect(await getFinishedWorkouts()).toEqual([]);
  });

  it.each([
    ['reps that are not a whole number above 0', 'UPDATE workout_set SET reps = 0 WHERE exercise_position = 0 AND position = 0'],
    ['reps that are not a number', "UPDATE workout_set SET reps = 'ten' WHERE exercise_position = 0 AND position = 0"],
    ['a weight that is not a number', "UPDATE workout_set SET weight = 'heavy' WHERE exercise_position = 0 AND position = 0"],
    ['no reps though it is logged', 'UPDATE workout_set SET reps = NULL WHERE exercise_position = 0 AND position = 0'],
    ['a done that is neither 1 nor 0', 'UPDATE workout_set SET done = 2 WHERE exercise_position = 0 AND position = 0'],
  ])('reads as none when a set has %s', async (_what, change) => {
    await saveDamaged(change);

    expect(await getCurrentWorkout()).toBeNull();
  });

  it('reads as none when an exercise has fewer sets than planned, as an older format saved it', async () => {
    await saveDamaged('DELETE FROM workout_set WHERE exercise_position = 0 AND position = 2');

    expect(await getCurrentWorkout()).toBeNull();
  });

  it('reads as none when the workout has no exercises', async () => {
    await saveDamaged('DELETE FROM workout_exercise');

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
    await slowNextWrite();
    saveCurrentWorkout(first);
    saveCurrentWorkout(second);

    expect((await getCurrentWorkout())?.dayNumber).toBe(2);
  });

  it('a discard made after a save that nobody waited for still wins', async () => {
    // The save's write is slow, so without the queue the discard would run
    // first and the save would bring the workout back.
    await slowNextWrite();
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

  it('keeps an exercise that had no sets logged, with no sets, and a workout with no sets logged at all', async () => {
    const nothingLogged = {
      ...workout,
      exercises: workout.exercises.map((exercise) => ({
        ...exercise,
        sets: exercise.sets.map((set) => ({ ...set, done: false })),
      })),
    };
    const partly = { ...workout, exercises: [workout.exercises[0], nothingLogged.exercises[1]] };

    const first = await finishWorkout(partly);
    const second = await finishWorkout(nothingLogged);

    expect(first.exercises[1].sets).toEqual([]);
    expect(second.exercises.map((exercise) => exercise.sets)).toEqual([[], []]);
    expect(await getFinishedWorkouts()).toEqual([first, second]);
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

  it('reads finished workouts oldest first', async () => {
    jest.useFakeTimers().setSystemTime(new Date('2026-02-01T10:00:00.000Z'));
    await finishWorkout({ ...workout, dayNumber: 3 });
    jest.setSystemTime(new Date('2026-02-02T10:00:00.000Z'));
    await finishWorkout({ ...workout, dayNumber: 1 });
    jest.setSystemTime(new Date('2026-02-03T10:00:00.000Z'));
    await finishWorkout({ ...workout, dayNumber: 2 });

    expect((await getFinishedWorkouts()).map((entry) => entry.dayNumber)).toEqual([3, 1, 2]);
  });

  it('leaves out one that does not fit, keeps the rest, and keeps them when finishing another', async () => {
    const kept = await finishWorkout(workout);
    await finishWorkout({ ...workout, dayNumber: 2 });
    await sql('DELETE FROM workout_exercise WHERE workout_id = (SELECT MAX(id) FROM workout)');

    expect(await getFinishedWorkouts()).toEqual([kept]);

    const added = await finishWorkout(workout);

    expect(await getFinishedWorkouts()).toEqual([kept, added]);
  });

  it('leaves out one with a set that does not fit', async () => {
    await finishWorkout(workout);
    await sql("UPDATE workout_set SET reps = 'ten'");

    expect(await getFinishedWorkouts()).toEqual([]);
  });

  it("can't be brought back by a save that started before the finish but was slower", async () => {
    await slowNextWrite();
    saveCurrentWorkout(workout);
    const finished = await finishWorkout(workout);

    expect(await getCurrentWorkout()).toBeNull();
    expect(await getFinishedWorkouts()).toEqual([finished]);
  });

  it('clears every finished workout and leaves the unfinished one', async () => {
    await finishWorkout(workout);
    await saveCurrentWorkout(workout);

    await clearFinishedWorkouts();

    expect(await getFinishedWorkouts()).toEqual([]);
    expect(await withDatabase((db) => db.getAllAsync('SELECT id FROM workout WHERE finished_at IS NOT NULL'))).toEqual([]);
    expect(await getCurrentWorkout()).toEqual(workout);
  });
});
