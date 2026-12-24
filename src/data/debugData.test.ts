import { SQLiteDatabase } from 'expo-sqlite';

import { getCalibrations } from './calibrationStorage';
import type { CalibrationResult } from './calibrationStorage';
import { deleteEverything } from './database';
import { clearAllData, clearSavedData, DATA_KINDS, summarizeSavedData } from './debugData';
import type { DataKind } from './debugData';
import { getProgram, saveProgram } from './programStorage';
import type { Program } from './programStorage';
import type { FinishedWorkout, Workout } from './workout';
import { getCurrentWorkout, getFinishedWorkouts, saveCurrentWorkout } from './workoutStorage';
import { makeOutdated, rowsOf, runSql } from '@/testing/database';
import { saveData } from '@/testing/savedData';

const UNREADABLE = "Saved, but can't be read";

const calibration = (exerciseId: string): CalibrationResult => ({
  exerciseId,
  repsCompleted: 10,
  weightUsed: 100,
  time: { kind: 'precise', seconds: 40 },
  effort: 3,
  notes: '',
  calibratedAt: '2026-12-01T00:00:00.000Z',
});

const program: Program = {
  exercises: [
    { exerciseId: 'bench', weeklySets: 6, reps: 10, weight: 135, restSeconds: 90 },
    { exerciseId: 'row', weeklySets: 6, reps: 10, weight: 95, restSeconds: 90 },
  ],
  days: [
    { exercises: [{ exerciseId: 'bench', sets: 3 }] },
    { exercises: [{ exerciseId: 'row', sets: 3 }] },
    { exercises: [{ exerciseId: 'bench', sets: 3 }] },
  ],
  warmupExerciseIds: [],
  updatedAt: '2026-12-01T00:00:00.000Z',
};

const exercise = {
  exerciseId: 'bench',
  name: 'Bench Press',
  plannedSets: 3,
  plannedReps: 10,
  plannedWeight: 135,
  sets: [{ reps: 10, weight: 135 }],
};

const currentWorkout: Workout = {
  dayNumber: 2,
  startedAt: '2026-12-10T17:00:00.000Z',
  exercises: [{ ...exercise, plannedSets: 1, sets: [{ reps: 10, weight: 135, done: false }] }],
};

const finished = (finishedAt: string): FinishedWorkout => ({
  dayNumber: 1,
  startedAt: finishedAt,
  finishedAt,
  exercises: [exercise],
});

const gym = { equipment: ['dumbbell', 'cable', 'machine'], updatedAt: '2026-12-01T00:00:00.000Z' };

/** One of everything, plus a table the app doesn't know about. */
async function storeEverything() {
  await saveData({
    calibrations: [calibration('bench'), calibration('row')],
    program,
    currentWorkout,
    workouts: [finished('2026-12-07T18:00:00.000Z'), finished('2026-12-09T18:00:00.000Z')],
    gym,
  });
  await runSql('CREATE TABLE something_else (id INTEGER)');
}

afterEach(async () => {
  jest.restoreAllMocks();
  await deleteEverything();
});

describe('DATA_KINDS', () => {
  it('lists every kind of saved data once, in the order the debug screen shows them', () => {
    expect(DATA_KINDS.map((kind) => kind.kind)).toEqual([
      'currentWorkout',
      'workouts',
      'calibration',
      'program',
      'gym',
    ]);
  });
});

describe('summarizeSavedData', () => {
  it('says nothing is saved for every kind on a fresh install', async () => {
    expect(await summarizeSavedData()).toEqual({
      currentWorkout: null,
      workouts: null,
      calibration: null,
      program: null,
      gym: null,
    });
  });

  it('describes what is saved for each kind', async () => {
    await storeEverything();

    expect(await summarizeSavedData()).toEqual({
      currentWorkout: 'Day 2, not finished',
      workouts: '2 finished workouts',
      calibration: '2 exercises calibrated',
      program: '2 exercises on 3 days',
      gym: '3 kinds of equipment',
    });
  });

  it('uses the singular for one of something, and leaves days out of a program not split into days', async () => {
    await saveData({
      calibrations: [calibration('bench')],
      program: { ...program, exercises: program.exercises.slice(0, 1), days: [] },
      workouts: [finished('2026-12-07T18:00:00.000Z')],
      gym: { ...gym, equipment: ['dumbbell'] },
    });

    const summary = await summarizeSavedData();

    expect(summary.calibration).toBe('1 exercise calibrated');
    expect(summary.program).toBe('1 exercise');
    expect(summary.workouts).toBe('1 finished workout');
    expect(summary.gym).toBe('1 kind of equipment');
  });

  it('describes a gym with nothing ticked', async () => {
    await saveData({ gym: { ...gym, equipment: [] } });

    expect((await summarizeSavedData()).gym).toBe('Bodyweight only');
  });

  it("says something is saved but can't be read, without throwing, when it's damaged", async () => {
    await storeEverything();
    await runSql("UPDATE program SET updated_at = x'00'");
    await runSql("UPDATE workout SET started_at = x'00'");
    await runSql("UPDATE gym SET updated_at = x'00'");
    await runSql("UPDATE calibration SET notes = x'00'");

    expect(await summarizeSavedData()).toEqual({
      currentWorkout: UNREADABLE,
      workouts: UNREADABLE,
      calibration: UNREADABLE,
      program: UNREADABLE,
      gym: UNREADABLE,
    });
  });

  it("counts only calibrations that can be read, and says how many can't be", async () => {
    await saveData({ calibrations: [calibration('bench'), calibration('row'), calibration('squat')] });
    await runSql("UPDATE calibration SET notes = x'00' WHERE exercise_id = 'squat'");

    expect((await summarizeSavedData()).calibration).toBe("2 exercises calibrated, 1 can't be read");
  });

  it("says a program from an older version can't be read, still describes the rest, and can clear it", async () => {
    await storeEverything();
    await makeOutdated('program_exercise', 'weekly_sets');

    const summary = await summarizeSavedData();
    expect(summary).toMatchObject({ program: UNREADABLE, calibration: '2 exercises calibrated', gym: '3 kinds of equipment' });

    await clearSavedData('program');
    expect(await summarizeSavedData()).toEqual({ ...summary, program: null });
  });

  it.each([
    ['calibration', 'effort', 'calibration'],
    ['calibration', 'exercise_id', 'calibration'],
    ['gym', 'updated_at', 'gym'],
  ] as const)("says and clears the same for an outdated %s table without %s", async (table, column, kind) => {
    await storeEverything();
    if (column === 'exercise_id') {
      // A primary key can't be dropped, so make the table again without it.
      await runSql('DROP TABLE calibration');
      await runSql('CREATE TABLE calibration (notes TEXT)');
      await runSql("INSERT INTO calibration (notes) VALUES ('old')");
    } else {
      await makeOutdated(table, column);
    }

    expect((await summarizeSavedData())[kind]).toBe(UNREADABLE);

    await clearSavedData(kind);
    expect((await summarizeSavedData())[kind]).toBeNull();
  });

  it("counts a finished workout that's damaged as saved", async () => {
    await saveData({ workouts: [finished('2026-12-07T18:00:00.000Z')] });
    await runSql("UPDATE workout_set SET reps = 'ten'");

    expect(await summarizeSavedData()).toMatchObject({ workouts: UNREADABLE, currentWorkout: null });
  });

  it("says both kinds of workout can't be read when the workout table has rows but no finished_at, and clearing everything fixes it", async () => {
    await makeOutdated('workout', 'finished_at');
    expect(await summarizeSavedData()).toMatchObject({ currentWorkout: null, workouts: null });
    await runSql("INSERT INTO workout (id, day_number, started_at) VALUES (1, 1, '2026-12-07T18:00:00.000Z')");

    expect(await summarizeSavedData()).toMatchObject({ currentWorkout: UNREADABLE, workouts: UNREADABLE });
    await expect(clearSavedData('currentWorkout')).rejects.toThrow('finished_at');

    await clearAllData();
    await saveCurrentWorkout(currentWorkout);
    expect(await getCurrentWorkout()).toEqual(currentWorkout);
  });

  it("fails when storage can't be read at all", async () => {
    await storeEverything();
    jest.spyOn(SQLiteDatabase.prototype, 'getAllAsync').mockRejectedValue(new Error('disk error'));

    await expect(summarizeSavedData()).rejects.toThrow('disk error');
  });
});

describe('clearSavedData', () => {
  it.each(DATA_KINDS.map(({ kind }) => kind))('clearing %s removes all of it and nothing else', async (kind: DataKind) => {
    await storeEverything();
    const before = await summarizeSavedData();

    await clearSavedData(kind);

    expect(await summarizeSavedData()).toEqual({ ...before, [kind]: null });
    expect(await rowsOf('something_else')).toEqual([]);
  });

  it('clearing the program takes its days and warmups with it', async () => {
    await saveData({ program: { ...program, warmupExerciseIds: ['jacks'] } });

    await clearSavedData('program');

    for (const table of ['program', 'program_exercise', 'program_day', 'program_day_exercise', 'program_warmup']) {
      expect(await rowsOf(table)).toEqual([]);
    }
  });

  it('clearing the unfinished workout keeps finished ones, and the other way round', async () => {
    await storeEverything();
    const history = await getFinishedWorkouts();

    await clearSavedData('currentWorkout');
    expect(await getCurrentWorkout()).toBeNull();
    expect(await getFinishedWorkouts()).toEqual(history);

    await saveCurrentWorkout(currentWorkout);
    await clearSavedData('workouts');
    expect(await getFinishedWorkouts()).toEqual([]);
    expect(await getCurrentWorkout()).toEqual(currentWorkout);
  });

  it('does nothing, without throwing, when the kind has nothing saved', async () => {
    await saveData({ program });

    await clearSavedData('calibration');

    expect(await getProgram()).toEqual(program);
  });
});

describe('clearAllData', () => {
  it("removes everything, including a table the app doesn't know about", async () => {
    await storeEverything();

    await clearAllData();

    expect(Object.values(await summarizeSavedData())).toEqual([null, null, null, null, null]);
    expect((await getCalibrations(['bench'])).size).toBe(0);
    await expect(rowsOf('something_else')).rejects.toThrow('no such table');
  });

  it('works with nothing saved', async () => {
    await clearAllData();
    await clearAllData();

    expect(await getProgram()).toBeNull();
  });

  it('after clearing everything, a program from an older version can be replaced by a new one', async () => {
    await saveProgram(program);
    await makeOutdated('program_exercise', 'weekly_sets');
    await expect(saveProgram(program)).rejects.toThrow('weekly_sets');

    await clearAllData();
    await saveProgram(program);

    expect((await getProgram())?.exercises).toEqual(program.exercises);
  });
});
