import type { SQLiteDatabase } from 'expo-sqlite';

import { createTables, dropEveryTable, TABLE_NAMES, withDatabase } from './database';

/** The names of the tables in the database, sorted. */
function tablesIn(db: SQLiteDatabase): Promise<string[]> {
  return db
    .getAllAsync<{ name: string }>("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' ORDER BY name")
    .then((rows) => rows.map((row) => row.name));
}

function columnsOf(db: SQLiteDatabase, table: string): Promise<string[]> {
  return db.getAllAsync<{ name: string }>(`PRAGMA table_info(${table})`).then((rows) => rows.map((row) => row.name));
}

afterEach(() => withDatabase(dropEveryTable));

describe('opening the database', () => {
  it('creates every table', async () => {
    const tables = await withDatabase(tablesIn);

    expect(tables).toEqual([...TABLE_NAMES].sort());
    expect(TABLE_NAMES).toEqual([
      'gym',
      'gym_equipment',
      'calibration',
      'program',
      'program_exercise',
      'program_day',
      'program_day_exercise',
      'program_warmup',
      'workout',
      'workout_exercise',
      'workout_set',
    ]);
  });

  it('turns foreign keys on, so deleting a program deletes its exercises', async () => {
    const left = await withDatabase(async (db) => {
      await db.runAsync('INSERT INTO program (id, updated_at) VALUES (?, ?)', [1, '2026-12-01T00:00:00.000Z']);
      await db.runAsync(
        'INSERT INTO program_exercise (program_id, exercise_id, position, weekly_sets, reps, weight, rest_seconds) VALUES (?, ?, ?, ?, ?, ?, ?)',
        [1, 'squat', 0, 4, 5, 225, 120]
      );
      await db.runAsync('DELETE FROM program');
      return db.getAllAsync('SELECT * FROM program_exercise');
    });

    expect(left).toEqual([]);
  });

  it('leaves a table of an older shape alone, and still creates the rest', async () => {
    const after = await withDatabase(async (db) => {
      await db.execAsync('DROP TABLE gym_equipment; DROP TABLE gym; CREATE TABLE gym (equipment TEXT); DROP TABLE calibration');
      await createTables(db);
      return { gym: await columnsOf(db, 'gym'), tables: await tablesIn(db) };
    });

    expect(after.gym).toEqual(['equipment']);
    expect(after.tables).toEqual([...TABLE_NAMES].sort());
  });

  it("still creates the other tables when one can't be created", async () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    const tables = await withDatabase(async (db) => {
      await db.execAsync('DROP TABLE workout_set; DROP TABLE calibration');
      const execAsync = db.execAsync.bind(db);
      const spy = jest.spyOn(db, 'execAsync').mockImplementation((source: string) =>
        source.includes('CREATE TABLE IF NOT EXISTS calibration ') ? Promise.reject(new Error('disk full')) : execAsync(source)
      );
      try {
        await createTables(db);
      } finally {
        spy.mockRestore();
      }
      return tablesIn(db);
    });

    expect(tables).toContain('workout_set');
    expect(tables).not.toContain('calibration');
    expect(warn).toHaveBeenCalledTimes(1);
    warn.mockRestore();
  });
});

describe('withDatabase', () => {
  it('runs tasks one at a time, in the order they were asked for', async () => {
    const events: string[] = [];
    const task = (name: string, wait: number) => () =>
      withDatabase(async () => {
        events.push(`${name} starts`);
        await new Promise((resolve) => setTimeout(resolve, wait));
        events.push(`${name} ends`);
      });

    await Promise.all([task('slow', 20)(), task('quick', 0)(), task('last', 5)()]);

    expect(events).toEqual(['slow starts', 'slow ends', 'quick starts', 'quick ends', 'last starts', 'last ends']);
  });

  it("doesn't let a task that fails stop the next", async () => {
    const failed = withDatabase(async () => {
      throw new Error('broken');
    });
    const next = withDatabase(async (db) => db.getFirstAsync<{ answer: number }>('SELECT 42 AS answer'));

    await expect(failed).rejects.toThrow('broken');
    expect(await next).toEqual({ answer: 42 });
  });

  it('gives the task its result back', async () => {
    expect(await withDatabase(async () => 'done')).toBe('done');
  });
});

describe('dropEveryTable', () => {
  it("drops a table no kind owns, and leaves every table empty and usable", async () => {
    const after = await withDatabase(async (db) => {
      await db.execAsync('CREATE TABLE left_over (note TEXT)');
      await db.runAsync('INSERT INTO gym (id, updated_at) VALUES (?, ?)', [1, '2026-12-01T00:00:00.000Z']);
      await db.runAsync('INSERT INTO gym_equipment (gym_id, position, equipment) VALUES (?, ?, ?)', [1, 0, 'dumbbell']);
      await db.runAsync('INSERT INTO workout (id, day_number, started_at) VALUES (?, ?, ?)', [1, 1, '2026-12-01T00:00:00.000Z']);
      // An older shape, which the clear has to replace.
      await db.execAsync('DROP TABLE program_warmup; CREATE TABLE program_warmup (ids TEXT)');

      await dropEveryTable(db);

      const counts: Record<string, number> = {};
      for (const table of TABLE_NAMES) {
        counts[table] = (await db.getFirstAsync<{ count: number }>(`SELECT COUNT(*) AS count FROM ${table}`))!.count;
      }
      await db.runAsync('INSERT INTO program (id, updated_at) VALUES (?, ?)', [1, '2026-12-01T00:00:00.000Z']);
      await db.runAsync('INSERT INTO program_warmup (program_id, position, exercise_id) VALUES (?, ?, ?)', [1, 0, 'cat_cow']);
      return { tables: await tablesIn(db), counts, warmups: await db.getAllAsync('SELECT exercise_id FROM program_warmup') };
    });

    expect(after.tables).toEqual([...TABLE_NAMES].sort());
    expect(Object.values(after.counts).every((count) => count === 0)).toBe(true);
    expect(after.warmups).toEqual([{ exercise_id: 'cat_cow' }]);
  });
});
