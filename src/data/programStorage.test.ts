import { SQLiteDatabase } from 'expo-sqlite';

import { deleteEverything } from './database';
import { saveProgram, getProgram } from './programStorage';
import type { Program, ProgramExerciseTarget } from './programStorage';
import { failStatements, makeOutdated, rowsOf, runSql } from '@/testing/database';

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
  jest.restoreAllMocks();
  await deleteEverything();
});

const target = (exerciseId: string, overrides: Partial<ProgramExerciseTarget> = {}): ProgramExerciseTarget => ({
  exerciseId,
  weeklySets: 4,
  reps: 8,
  weight: 135,
  restSeconds: 90,
  ...overrides,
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
      days: [],
      warmupExerciseIds: [],
    });

    const stored = await getProgram();

    expect(stored?.exercises).toEqual([]);
    expect(stored?.warmupExerciseIds).toEqual([]);
    expect(await rowsOf('program')).toHaveLength(1);
  });

  it('keeps the order of exercises, day exercises and warmups', async () => {
    const saved: Program = {
      ...program,
      // Out of alphabetical order, and a different order each time.
      exercises: [target('squat'), target('bench'), target('row')],
      days: [
        { exercises: [{ exerciseId: 'row', sets: 1 }, { exerciseId: 'squat', sets: 2 }, { exerciseId: 'bench', sets: 3 }] },
        { exercises: [{ exerciseId: 'bench', sets: 1 }, { exerciseId: 'row', sets: 3 }] },
      ],
      warmupExerciseIds: ['jacks', 'arm_circles', 'cat_cow'],
    };

    await saveProgram(saved);

    expect(await getProgram()).toEqual({ ...saved, updatedAt: expect.any(String) });
  });

  it('keeps blank reps and weight blank, and a weight of 62.5', async () => {
    const exercises = [target('squat', { reps: null, weight: null }), target('bench', { reps: null, weight: 62.5 })];
    await saveProgram({ ...program, exercises, days: [] });

    expect((await getProgram())?.exercises).toEqual(exercises);
  });

  it('keeps an empty day between two others', async () => {
    const days = [program.days[0], { exercises: [] }, program.days[1]];
    await saveProgram({ ...program, days });

    expect((await getProgram())?.days).toEqual(days);
  });

  it('tells a program with nothing in it from no program', async () => {
    await saveProgram({ ...program, exercises: [], days: [], warmupExerciseIds: [] });

    expect(await getProgram()).toEqual({ exercises: [], days: [], warmupExerciseIds: [], updatedAt: expect.any(String) });
  });

  it('keeps the old program, days and warmup when saving fails partway', async () => {
    const before = { ...program, exercises: [...program.exercises, target('squat'), target('row'), target('curl')] };
    await saveProgram(before);
    // The last thing saved, once everything else has been replaced.
    failStatements('INSERT INTO program_warmup');

    await expect(
      saveProgram({ ...program, exercises: [target('squat')], days: [], warmupExerciseIds: ['jacks'] })
    ).rejects.toThrow('disk full');

    expect(await getProgram()).toEqual({ ...before, updatedAt: expect.any(String) });
  });
});

describe('a program that cannot be read in full', () => {
  it('keeps at most seven days', async () => {
    await saveProgram({ ...program, exercises: [], days: Array.from({ length: 9 }, () => ({ exercises: [] })) });

    expect((await getProgram())?.days).toHaveLength(7);
  });

  it("drops day entries that don't fit instead of failing", async () => {
    await saveProgram({ ...program, exercises: [target('bench'), target('squat'), target('row')], days: [
      { exercises: [{ exerciseId: 'bench', sets: 2 }, { exerciseId: 'squat', sets: 4 }] },
      { exercises: [{ exerciseId: 'bench', sets: 1 }, { exerciseId: 'squat', sets: 4 }] },
      { exercises: [{ exerciseId: 'bench', sets: 1 }, { exerciseId: 'row', sets: 1 }] },
    ] });
    await runSql('PRAGMA foreign_keys = OFF');
    await runSql("INSERT INTO program_day_exercise (day_number, exercise_id, position, sets) VALUES (1, 'deadlift', 2, 3)");
    await runSql("UPDATE program_day_exercise SET sets = 0 WHERE day_number = 2 AND exercise_id = 'bench'");
    await runSql("UPDATE program_day_exercise SET sets = 'three' WHERE day_number = 3 AND exercise_id = 'bench'");
    await runSql("UPDATE program_day_exercise SET sets = 1.5 WHERE day_number = 3 AND exercise_id = 'row'");

    const stored = await getProgram();

    expect(stored?.days).toEqual([
      { exercises: [{ exerciseId: 'bench', sets: 2 }, { exerciseId: 'squat', sets: 4 }] },
      { exercises: [{ exerciseId: 'squat', sets: 4 }] },
      { exercises: [] },
    ]);
    expect(stored?.exercises).toHaveLength(3);
    expect(stored?.warmupExerciseIds).toEqual(program.warmupExerciseIds);
  });

  it.each([
    ['a weekly target', "UPDATE program_exercise SET weekly_sets = 'many' WHERE exercise_id = 'squat'"],
    ["a target's reps", "UPDATE program_exercise SET reps = 'some' WHERE exercise_id = 'squat'"],
    ["a target's rest", "UPDATE program_exercise SET rest_seconds = 'long' WHERE exercise_id = 'squat'"],
    ['a warmup', "UPDATE program_warmup SET exercise_id = x'00'"],
    ['its time', "UPDATE program SET updated_at = x'00'"],
  ])("reads as none when %s doesn't fit, and can be replaced", async (_what, damage) => {
    await saveProgram({ ...program, exercises: [...program.exercises, target('squat')] });
    await runSql(damage);

    expect(await getProgram()).toBeNull();

    await saveProgram(program);
    expect(await getProgram()).toEqual({ ...program, updatedAt: expect.any(String) });
  });

  it.each([
    ['program', 'updated_at'],
    ['program_exercise', 'weekly_sets'],
    ['program_exercise', 'weight'],
    ['program_day_exercise', 'position'],
    ['program_warmup', 'position'],
  ])('reads as none when a table is from an older version: %s without %s', async (table, column) => {
    await saveProgram(program);
    await makeOutdated(table, column);

    expect(await getProgram()).toBeNull();
  });

  // Every day would otherwise look empty, as if the user had placed nothing.
  it('reads as none, not as a program with empty days, when the day sets are from an older version', async () => {
    await saveProgram(program);
    await makeOutdated('program_day_exercise', 'sets');

    expect(await getProgram()).toBeNull();
  });

  // Nothing would go in the outdated table, so without a check the save would
  // look fine, remove the old program, and still read as none.
  it.each([
    ['program_day_exercise', 'sets'],
    ['program_warmup', 'position'],
  ])('fails to save, keeping what was there, when a table it leaves empty is outdated: %s', async (table, column) => {
    await saveProgram(program);
    await makeOutdated(table, column);

    await expect(saveProgram({ ...program, exercises: [target('squat')], days: [], warmupExerciseIds: [] })).rejects.toThrow();

    expect((await rowsOf('program_exercise')).map((row) => row.exercise_id)).toEqual(['barbell-bench-press']);
  });

  it('throws when storage fails', async () => {
    await saveProgram(program);
    jest.spyOn(SQLiteDatabase.prototype, 'getAllAsync').mockRejectedValueOnce(new Error('disk error'));

    await expect(getProgram()).rejects.toThrow('disk error');
  });
});
