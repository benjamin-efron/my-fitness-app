import { dropEveryTable, withDatabase } from './database';
import { getGym, saveGym } from './gymStorage';
import { getProgram, saveProgram } from './programStorage';

afterEach(async () => {
  await withDatabase(dropEveryTable);
  jest.useRealTimers();
});

/** Writes a gym row as it is, for gyms the app would never save itself. */
function storeGymRow(updatedAt: unknown, equipment: unknown[] = []) {
  return withDatabase(async (db) => {
    await db.execAsync(`INSERT INTO gym (id, updated_at) VALUES (1, ${updatedAt})`);
    for (const [position, type] of equipment.entries()) {
      await db.execAsync(`INSERT INTO gym_equipment (gym_id, position, equipment) VALUES (1, ${position}, ${type})`);
    }
  });
}

describe('saveGym / getGym', () => {
  it('round-trips the equipment, dropping repeats and what needs no gear, stamped with the time of the save', async () => {
    jest.useFakeTimers().setSystemTime(new Date('2026-12-11T09:30:00.000Z'));

    await saveGym(['dumbbell', 'bodyweight', 'dumbbell', 'cable', 'none']);

    expect(await getGym()).toEqual({ equipment: ['dumbbell', 'cable'], updatedAt: '2026-12-11T09:30:00.000Z' });
  });

  it('saves a gym with no equipment, which still counts as set up', async () => {
    await saveGym([]);

    expect(await getGym()).toEqual({ equipment: [], updatedAt: expect.any(String) });
  });

  it('keeps the equipment in the order it was ticked', async () => {
    await saveGym(['machine', 'barbell', 'cable', 'dumbbell']);

    expect((await getGym())?.equipment).toEqual(['machine', 'barbell', 'cable', 'dumbbell']);
  });

  it('keeps only the second of two saves', async () => {
    await saveGym(['machine', 'barbell']);
    await saveGym(['cable']);

    expect((await getGym())?.equipment).toEqual(['cable']);
    expect(await withDatabase((db) => db.getAllAsync('SELECT * FROM gym_equipment'))).toHaveLength(1);
  });

  it('leaves the rest of what is saved alone', async () => {
    const program = { exercises: [], days: [], warmupExerciseIds: ['cat_cow'], updatedAt: '2026-01-01T00:00:00.000Z' };
    await saveProgram(program);

    await saveGym(['machine']);

    expect(await getProgram()).toMatchObject({ warmupExerciseIds: ['cat_cow'] });
  });

  it('returns null when nothing is saved', async () => {
    expect(await getGym()).toBeNull();
  });

  it.each([
    ['an updatedAt that is not text', "X'00'", []],
    ['equipment that is not text', "'2026-12-11T00:00:00.000Z'", ["'dumbbell'", "X'01'"]],
  ])('returns null, never part of a gym, when the saved gym has %s', async (_, updatedAt, equipment) => {
    await storeGymRow(updatedAt, equipment);

    expect(await getGym()).toBeNull();
  });

  it('returns null, rather than throwing, when the gym table has an older shape', async () => {
    await withDatabase((db) =>
      db.execAsync(
        `DROP TABLE gym_equipment; DROP TABLE gym; CREATE TABLE gym (equipment TEXT); INSERT INTO gym (equipment) VALUES ('["dumbbell"]')`
      )
    );

    expect(await getGym()).toBeNull();
  });
});
