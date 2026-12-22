import type { CalibrationResult } from './calibrationStorage';
import { getCalibration, getCalibrations } from './calibrationStorage';
import { dropEveryTable, withDatabase } from './database';
import { getGym, saveGym } from './gymStorage';
import { getProgram } from './programStorage';
import type { Program } from './programStorage';
import { seedSavedData } from './seed';
import type { SeedData } from './seed';
import type { FinishedWorkout, Workout } from './workout';
import { finishWorkout, getCurrentWorkout, getFinishedWorkouts, saveCurrentWorkout } from './workoutStorage';

const calibration: CalibrationResult = {
  exerciseId: 'bench',
  repsCompleted: 10,
  weightUsed: 135,
  time: { kind: 'precise', seconds: 40 },
  effort: 4,
  notes: 'easy',
  calibratedAt: '2026-11-01T08:00:00.000Z',
};

const program: Program = {
  exercises: [
    { exerciseId: 'bench', weeklySets: 6, reps: 10, weight: 135, restSeconds: 90 },
    { exerciseId: 'row', weeklySets: 6, reps: 10, weight: null, restSeconds: 60 },
  ],
  days: [{ exercises: [{ exerciseId: 'bench', sets: 3 }, { exerciseId: 'row', sets: 3 }] }, { exercises: [] }],
  warmupExerciseIds: ['cat_cow'],
  updatedAt: '2026-11-02T08:00:00.000Z',
};

const currentWorkout: Workout = {
  dayNumber: 1,
  startedAt: '2026-12-10T17:00:00.000Z',
  exercises: [
    {
      exerciseId: 'bench',
      name: 'Bench Press',
      plannedSets: 2,
      plannedReps: 10,
      plannedWeight: 135,
      sets: [
        { reps: 10, weight: 135, done: true },
        { reps: null, weight: 135, done: false },
      ],
    },
  ],
};

const finished = (finishedAt: string, dayNumber = 1): FinishedWorkout => ({
  dayNumber,
  startedAt: finishedAt,
  finishedAt,
  exercises: [
    { exerciseId: 'row', name: 'Row', plannedSets: 3, plannedReps: 10, plannedWeight: null, sets: [{ reps: 10, weight: null }] },
  ],
});

const everything: SeedData = {
  gym: { equipment: ['barbell', 'cable'], updatedAt: '2026-11-03T08:00:00.000Z' },
  calibrations: [calibration, { ...calibration, exerciseId: 'row', time: { kind: 'approximate', bucket: 'long' } }],
  program,
  currentWorkout,
  workouts: [finished('2026-12-07T18:00:00.000Z', 2), finished('2026-12-09T18:00:00.000Z')],
};

afterEach(() => withDatabase(dropEveryTable));

describe('seedSavedData', () => {
  it('saves everything given exactly, times included', async () => {
    await seedSavedData(everything);

    expect(await getGym()).toEqual(everything.gym);
    expect([...(await getCalibrations(['bench', 'row'])).values()]).toEqual(everything.calibrations);
    expect(await getProgram()).toEqual(program);
    expect(await getCurrentWorkout()).toEqual(currentWorkout);
    expect(await getFinishedWorkouts()).toEqual(everything.workouts);
  });

  it('replaces anything saved before', async () => {
    await seedSavedData(everything);
    await saveGym(['machine']);

    await seedSavedData({ calibrations: [{ ...calibration, exerciseId: 'squat' }] });

    expect(await getGym()).toBeNull();
    expect(await getCalibration('bench')).toBeNull();
    expect(await getCalibration('squat')).toMatchObject({ exerciseId: 'squat' });
  });

  it('saves a kind left out as nothing', async () => {
    await seedSavedData({ gym: everything.gym });

    expect(await getGym()).toEqual(everything.gym);
    expect(await getCalibrations(['bench', 'row'])).toEqual(new Map());
    expect(await getProgram()).toBeNull();
    expect(await getCurrentWorkout()).toBeNull();
    expect(await getFinishedWorkouts()).toEqual([]);
  });

  it('is seen by a read started straight after it, without waiting for it', async () => {
    const seeding = seedSavedData(everything);
    const reading = getProgram();

    expect(await reading).toEqual(program);
    await seeding;
  });

  it('puts a seeded unfinished workout after the seeded history when it is finished', async () => {
    await seedSavedData({ currentWorkout, workouts: everything.workouts });
    await saveCurrentWorkout(currentWorkout);

    const added = await finishWorkout(currentWorkout);

    expect(await getFinishedWorkouts()).toEqual([...everything.workouts!, added]);
    expect(await getCurrentWorkout()).toBeNull();
  });
});
