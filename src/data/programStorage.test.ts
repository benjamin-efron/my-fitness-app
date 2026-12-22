import { dropEveryTable, withDatabase } from './database';
import { saveProgram, getProgram } from './programStorage';
import type { Program, ProgramExerciseTarget } from './programStorage';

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
  await withDatabase(dropEveryTable);
  jest.restoreAllMocks();
  jest.useRealTimers();
});

const bench: ProgramExerciseTarget = { exerciseId: 'bench', weeklySets: 4, reps: 8, weight: 135, restSeconds: 90 };
const squat: ProgramExerciseTarget = { exerciseId: 'squat', weeklySets: 4, reps: 5, weight: 225, restSeconds: 120 };

function saved(overrides: Partial<Program>): Program {
  return { exercises: [], days: [], warmupExerciseIds: [], updatedAt: '2020-01-01T00:00:00.000Z', ...overrides };
}

/** Runs raw SQL, for programs the app would never save itself. */
function sql(source: string) {
  return withDatabase((db) => db.execAsync(source));
}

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

  it('reads back days and warmups in their order, keeping a day with no exercises', async () => {
    const split = saved({
      exercises: [squat, bench],
      days: [
        { exercises: [{ exerciseId: 'squat', sets: 2 }, { exerciseId: 'bench', sets: 1 }] },
        { exercises: [] },
        { exercises: [{ exerciseId: 'bench', sets: 3 }, { exerciseId: 'squat', sets: 2 }] },
      ],
      warmupExerciseIds: ['jumping_jacks', 'cat_cow', 'hip_circles'],
    });

    await saveProgram(split);

    expect(await getProgram()).toEqual({ ...split, updatedAt: expect.any(String) });
  });

  it('keeps a weight with decimals and targets with no reps or weight', async () => {
    const targets = [{ ...bench, weight: 47.5 }, { ...squat, reps: null, weight: null }];

    await saveProgram(saved({ exercises: targets }));

    expect((await getProgram())?.exercises).toEqual(targets);
  });

  it('replaces the days and warmups too on a second save', async () => {
    await saveProgram(
      saved({
        exercises: [bench, squat],
        days: [{ exercises: [{ exerciseId: 'bench', sets: 2 }] }, { exercises: [{ exerciseId: 'squat', sets: 2 }] }],
        warmupExerciseIds: ['cat_cow', 'hip_circles'],
      })
    );

    await saveProgram(saved({ exercises: [squat], days: [{ exercises: [{ exerciseId: 'squat', sets: 4 }] }], warmupExerciseIds: ['arm_circles'] }));

    expect(await getProgram()).toMatchObject({
      exercises: [squat],
      days: [{ exercises: [{ exerciseId: 'squat', sets: 4 }] }],
      warmupExerciseIds: ['arm_circles'],
    });
    const counts = await withDatabase((db) =>
      db.getFirstAsync(
        `SELECT (SELECT COUNT(*) FROM program_exercise) AS exercises, (SELECT COUNT(*) FROM program_day) AS days,
          (SELECT COUNT(*) FROM program_day_exercise) AS entries, (SELECT COUNT(*) FROM program_warmup) AS warmups`
      )
    );
    expect(counts).toEqual({ exercises: 1, days: 1, entries: 1, warmups: 1 });
  });

  it('saves a program with a repeated exercise without it, keeping the first entry and the order', async () => {
    await saveProgram(saved({ exercises: [squat, bench, { ...squat, weeklySets: 2 }] }));

    const stored = await getProgram();

    expect(stored?.exercises.map((target) => target.exerciseId)).toEqual(['squat', 'bench']);
    expect(stored?.exercises[0].weeklySets).toBe(4);
  });

  it('saves at most seven days', async () => {
    await saveProgram(saved({ days: Array.from({ length: 9 }, () => ({ exercises: [] })) }));

    expect((await getProgram())?.days).toHaveLength(7);
  });

  it("saves a program without the day entries that don't fit, instead of failing", async () => {
    await saveProgram(
      saved({
        exercises: [bench, squat],
        days: [
          {
            exercises: [
              { exerciseId: 'bench', sets: 2 },
              { exerciseId: 'bench', sets: 5 }, // same exercise twice on one day
              { exerciseId: 'deadlift', sets: 3 }, // not in the weekly targets
              { exerciseId: 'squat', sets: 0 }, // not a positive number of sets
              { exerciseId: 'squat', sets: 'three' as unknown as number },
              { exerciseId: 'squat', sets: 1.5 }, // not a whole number
            ],
          },
          { exercises: 'not a list' as unknown as [] },
          null as unknown as { exercises: [] },
          { exercises: [{ exerciseId: 'squat', sets: 4 }] },
        ],
      })
    );

    expect((await getProgram())?.days).toEqual([
      { exercises: [{ exerciseId: 'bench', sets: 2 }] },
      { exercises: [] },
      { exercises: [] },
      { exercises: [{ exerciseId: 'squat', sets: 4 }] },
    ]);
  });

  it("drops saved day entries that don't fit when reading", async () => {
    await saveProgram(saved({ exercises: [bench, squat], days: [{ exercises: [] }, { exercises: [] }] }));
    await sql(`INSERT INTO program_day_exercise (program_id, day_number, exercise_id, position, sets) VALUES
      (1, 1, 'bench', 0, 0), (1, 1, 'squat', 1, 'three'), (1, 2, 'squat', 0, 1.5), (1, 2, 'bench', 1, 3)`);

    expect((await getProgram())?.days).toEqual([{ exercises: [] }, { exercises: [{ exerciseId: 'bench', sets: 3 }] }]);
  });

  it('keeps at most seven of the days saved', async () => {
    await saveProgram(saved({}));
    await sql(`INSERT INTO program_day (program_id, day_number) VALUES (1, 1), (1, 2), (1, 3), (1, 4), (1, 5), (1, 6), (1, 7), (1, 8)`);

    expect((await getProgram())?.days).toHaveLength(7);
  });

  it('throws when the program table has an older shape, so the program is never read as none and replaced', async () => {
    await sql(
      `DROP TABLE program_day_exercise; DROP TABLE program_warmup; DROP TABLE program_day; DROP TABLE program_exercise; DROP TABLE program;
      CREATE TABLE program (data TEXT); INSERT INTO program VALUES ('{"exercises":[]}')`
    );

    await expect(getProgram()).rejects.toThrow();
  });

  it('saves the same exercise twice on one day once, keeping the first', async () => {
    await saveProgram(
      saved({
        exercises: [bench],
        days: [{ exercises: [{ exerciseId: 'bench', sets: 2 }, { exerciseId: 'bench', sets: 3 }] }],
      })
    );

    expect((await getProgram())?.days).toEqual([{ exercises: [{ exerciseId: 'bench', sets: 2 }] }]);
  });

  it('applies two saves started one after the other without waiting, and the second is what reads back', async () => {
    const first = saveProgram(saved({ exercises: [bench] }));
    const second = saveProgram(saved({ exercises: [squat], warmupExerciseIds: ['cat_cow'] }));

    await expect(Promise.all([first, second])).resolves.toEqual([undefined, undefined]);
    expect(await getProgram()).toMatchObject({ exercises: [squat], warmupExerciseIds: ['cat_cow'] });
  });
});
