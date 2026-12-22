import type { CalibrationResult } from './calibrationStorage';
import { getCalibrations } from './calibrationStorage';
import { TABLE_NAMES, withDatabase } from './database';
import { clearAllData, clearSavedData, DATA_KINDS, summarizeSavedData } from './debugData';
import type { DataKind, DataSummary } from './debugData';
import { getGym } from './gymStorage';
import { getProgram, saveProgram } from './programStorage';
import type { Program } from './programStorage';
import { seedSavedData } from './seed';
import type { FinishedWorkout, Workout } from './workout';
import { finishWorkout, getCurrentWorkout, getFinishedWorkouts, saveCurrentWorkout } from './workoutStorage';
import { replaceWithOlderShape as replaceTableWithOlderShape } from '@/testing/database';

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

/** Runs raw SQL, for data the app would never save itself. */
function sql(source: string) {
  return withDatabase((db) => db.execAsync(source));
}

/** One of everything, with days of exercises and both kinds of workout, plus a table the app doesn't know about. */
async function storeEverything() {
  await seedSavedData({
    calibrations: [calibration('bench'), calibration('row')],
    program,
    currentWorkout,
    workouts: [finished('2026-12-07T18:00:00.000Z'), finished('2026-12-09T18:00:00.000Z')],
    gym,
  });
  await sql("CREATE TABLE something_else (note TEXT); INSERT INTO something_else VALUES ('left over')");
}

/** The tables in the database that have rows, sorted. */
async function tablesWithRows(): Promise<string[]> {
  return withDatabase(async (db) => {
    const tables = await db.getAllAsync<{ name: string }>(
      "SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' ORDER BY name"
    );
    const withRows: string[] = [];
    for (const { name } of tables) {
      if ((await db.getFirstAsync<{ count: number }>(`SELECT COUNT(*) AS count FROM ${name}`))!.count > 0) {
        withRows.push(name);
      }
    }
    return withRows;
  });
}

/** Replaces a kind's main table with one of an older shape, holding a row. */
async function replaceWithOlderShape(table: 'program' | 'workout' | 'gym' | 'calibration') {
  const children: Record<typeof table, string[]> = {
    program: ['program_day_exercise', 'program_warmup', 'program_day', 'program_exercise'],
    workout: ['workout_set', 'workout_exercise'],
    gym: ['gym_equipment'],
    calibration: [],
  };
  // The children keep their shape, and their references to the old table no longer fit.
  await withDatabase(async (db) => {
    await db.execAsync('PRAGMA foreign_keys = OFF');
    await db.execAsync(`DROP TABLE ${table}; CREATE TABLE ${table} (data TEXT); INSERT INTO ${table} VALUES ('{}')`);
    await db.execAsync('PRAGMA foreign_keys = ON');
  });
  return children[table];
}

const nothingSaved: DataSummary = { currentWorkout: null, workouts: null, calibration: null, program: null, gym: null };

beforeEach(() => clearAllData());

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
    await seedSavedData({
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
    await seedSavedData({ gym: { ...gym, equipment: [] } });

    expect((await summarizeSavedData()).gym).toBe('Bodyweight only');
  });

  it("says something is saved but can't be read, without throwing, when its rows don't fit", async () => {
    await storeEverything();
    await sql(`UPDATE workout_set SET reps = 'ten'; UPDATE gym SET updated_at = X'00'`);

    const summary = await summarizeSavedData();

    expect(summary.currentWorkout).toBe("Saved, but can't be read");
    expect(summary.workouts).toBe("Saved, but can't be read");
    expect(summary.gym).toBe("Saved, but can't be read");
    expect(summary.program).toBe('2 exercises on 3 days');
  });

  it.each([
    ['program', 'program'],
    ['gym', 'gym'],
    ['calibration', 'calibration'],
  ] as const)("says %s is saved but can't be read, without throwing, when its table has an older shape", async (kind, table) => {
    await storeEverything();
    await replaceWithOlderShape(table);

    const summary = await summarizeSavedData();

    expect(summary[kind]).toBe("Saved, but can't be read");
    expect(summary.currentWorkout).toBe('Day 2, not finished');
  });

  it("says both workout kinds are saved but can't be read when the workout table has an older shape with rows", async () => {
    await storeEverything();
    await replaceWithOlderShape('workout');

    const summary = await summarizeSavedData();

    expect(summary.currentWorkout).toBe("Saved, but can't be read");
    expect(summary.workouts).toBe("Saved, but can't be read");
    expect(summary.program).toBe('2 exercises on 3 days');
  });

  it("counts only calibrations that can be read, and says how many can't be", async () => {
    await seedSavedData({ calibrations: [calibration('bench'), calibration('row'), calibration('squat')] });
    await sql("UPDATE calibration SET weight_used = 'heavy' WHERE exercise_id = 'squat'");

    expect((await summarizeSavedData()).calibration).toBe("2 exercises calibrated, 1 can't be read");
  });

  it("says calibration is saved but can't be read when no calibration can be", async () => {
    await seedSavedData({ calibrations: [calibration('squat'), calibration('row')] });
    await sql("UPDATE calibration SET weight_used = 'heavy' WHERE exercise_id = 'squat'; UPDATE calibration SET effort = 9 WHERE exercise_id = 'row'");

    expect((await summarizeSavedData()).calibration).toBe("Saved, but can't be read");
  });

  it("counts a calibration the app would ignore as one that can't be read", async () => {
    await seedSavedData({ calibrations: [calibration('bench'), calibration('row')] });
    await sql("UPDATE calibration SET notes = X'00' WHERE exercise_id = 'row'");

    expect((await summarizeSavedData()).calibration).toBe("1 exercise calibrated, 1 can't be read");
  });

  it('describes a program with no exercises as one with 0 exercises', async () => {
    await saveProgram({ ...program, exercises: [], days: [], warmupExerciseIds: ['cat_cow'] });

    expect((await summarizeSavedData()).program).toBe('0 exercises');
  });
});

describe('clearSavedData', () => {
  const tablesOf: Record<DataKind, string[]> = {
    currentWorkout: [],
    workouts: [],
    calibration: ['calibration'],
    program: ['program', 'program_day', 'program_day_exercise', 'program_exercise'],
    gym: ['gym', 'gym_equipment'],
  };
  const everyTable = [...TABLE_NAMES.filter((table) => table !== 'program_warmup'), 'something_else'].sort();
  const everythingSaved: DataSummary = {
    currentWorkout: 'Day 2, not finished',
    workouts: '2 finished workouts',
    calibration: '2 exercises calibrated',
    program: '2 exercises on 3 days',
    gym: '3 kinds of equipment',
  };

  it.each(Object.keys(tablesOf) as DataKind[])('clearing %s removes all of it and nothing else', async (kind) => {
    await storeEverything();

    await clearSavedData(kind);

    expect(await summarizeSavedData()).toEqual({ ...everythingSaved, [kind]: null });
    expect(await tablesWithRows()).toEqual(everyTable.filter((table) => !tablesOf[kind].includes(table)));
  });

  it('clearing the program takes its days and warmups with it', async () => {
    await seedSavedData({ program: { ...program, warmupExerciseIds: ['cat_cow'] } });

    await clearSavedData('program');

    expect(await tablesWithRows()).toEqual([]);
  });

  it('clearing the unfinished workout keeps the history, and the other way round', async () => {
    await storeEverything();

    await clearSavedData('currentWorkout');

    expect(await getCurrentWorkout()).toBeNull();
    expect(await getFinishedWorkouts()).toHaveLength(2);

    await saveCurrentWorkout(currentWorkout);
    await clearSavedData('workouts');

    expect(await getFinishedWorkouts()).toEqual([]);
    expect(await getCurrentWorkout()).toEqual(currentWorkout);
  });

  it('reports nothing saved for a kind once it is cleared', async () => {
    await storeEverything();

    await clearSavedData('calibration');

    const summary = await summarizeSavedData();
    expect(summary.calibration).toBeNull();
    expect(summary.program).toBe('2 exercises on 3 days');
  });

  it('does nothing, without throwing, when the kind has nothing saved', async () => {
    await saveProgram(program);

    await clearSavedData('calibration');

    expect(await summarizeSavedData()).toEqual({ ...nothingSaved, program: '2 exercises on 3 days' });
  });

  it.each([
    ['program', 'program'],
    ['gym', 'gym'],
    ['calibration', 'calibration'],
  ] as const)('clears %s when its table has an older shape, so it can be saved again', async (kind, table) => {
    await storeEverything();
    await replaceWithOlderShape(table);

    await clearSavedData(kind);

    expect(await summarizeSavedData()).toEqual({ ...everythingSaved, [kind]: null });
    await seedSavedData({ calibrations: [calibration('bench')], program, gym });
    expect(await getProgram()).toEqual(program);
    expect(await getGym()).toEqual(gym);
    expect([...(await getCalibrations(['bench'])).keys()]).toEqual(['bench']);
  });

  it('lets a program be saved and read once one of an older shape is cleared', async () => {
    await replaceWithOlderShape('program');
    await expect(saveProgram(program)).rejects.toThrow();

    await clearSavedData('program');
    await saveProgram(program);

    expect(await getProgram()).toEqual({ ...program, updatedAt: expect.any(String) });
  });

  it.each(['currentWorkout', 'workouts'] as const)(
    'clears %s when the workout table has an older shape, which clears both, and a workout can then be saved and read',
    async (kind) => {
      await storeEverything();
      await replaceWithOlderShape('workout');

      await clearSavedData(kind);

      expect(await summarizeSavedData()).toEqual({ ...everythingSaved, currentWorkout: null, workouts: null });
      await saveCurrentWorkout(currentWorkout);
      expect(await getCurrentWorkout()).toEqual(currentWorkout);
    }
  );
});

describe('clearAllData', () => {
  it("empties every table, including ones the app doesn't know about", async () => {
    await storeEverything();
    await replaceWithOlderShape('gym');

    await clearAllData();

    expect(await tablesWithRows()).toEqual([]);
    expect(await summarizeSavedData()).toEqual(nothingSaved);
    expect(
      await withDatabase((db) => db.getAllAsync("SELECT name FROM sqlite_master WHERE name = 'something_else'"))
    ).toEqual([]);
    await seedSavedData({ gym });
    expect(await getGym()).toEqual(gym);
  });
});

describe('a kind with one of its other tables of an older shape', () => {
  // A later version is as likely to change a child table, such as the sets,
  // as a kind's main one. Clearing the kind still has to let it be saved again.
  const savedAgain: Record<'currentWorkout' | 'workouts' | 'program' | 'gym', () => Promise<unknown>> = {
    currentWorkout: async () => {
      await saveCurrentWorkout(currentWorkout);
      return getCurrentWorkout();
    },
    workouts: async () => {
      const added = await finishWorkout({
        ...currentWorkout,
        exercises: [{ ...currentWorkout.exercises[0], sets: [{ reps: 10, weight: 135, done: true }] }],
      });
      expect(await getFinishedWorkouts()).toEqual([added]);
      return added;
    },
    program: async () => {
      await saveProgram(program);
      return getProgram();
    },
    gym: async () => {
      await seedSavedData({ gym });
      return getGym();
    },
  };

  it.each([
    ['currentWorkout', 'workout_exercise'],
    ['currentWorkout', 'workout_set'],
    ['workouts', 'workout_exercise'],
    ['workouts', 'workout_set'],
    ['program', 'program_exercise'],
    ['program', 'program_day_exercise'],
    ['gym', 'gym_equipment'],
  ] as const)("shows %s as saved but unreadable when %s has an older shape, and once it's cleared it can be saved and read again", async (kind, table) => {
    await storeEverything();
    await replaceTableWithOlderShape(table);

    expect((await summarizeSavedData())[kind]).toBe("Saved, but can't be read");

    await clearSavedData(kind);

    expect((await summarizeSavedData())[kind]).toBeNull();
    expect(await savedAgain[kind]()).not.toBeNull();
  });
});
