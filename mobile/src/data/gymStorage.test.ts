import { SQLiteDatabase } from 'expo-sqlite';

import { deleteEverything } from './database';
import { getGym, saveGym } from './gymStorage';
import { failStatements, makeOutdated, rowsOf, runSql } from '@/testing/database';

afterEach(async () => {
  jest.restoreAllMocks();
  jest.useRealTimers();
  await deleteEverything();
});

describe('saveGym / getGym', () => {
  it('round-trips the equipment in order, dropping repeats and what needs no gear, stamped with the time of the save', async () => {
    jest.useFakeTimers().setSystemTime(new Date('2026-12-11T09:30:00.000Z'));

    await saveGym(['dumbbell', 'bodyweight', 'dumbbell', 'cable', 'none', 'band']);

    expect(await getGym()).toEqual({ equipment: ['dumbbell', 'cable', 'band'], updatedAt: '2026-12-11T09:30:00.000Z' });
  });

  it('saves a gym with no equipment, which still counts as set up', async () => {
    await saveGym([]);

    expect(await getGym()).toEqual({ equipment: [], updatedAt: expect.any(String) });
  });

  it('replaces the gym before it', async () => {
    await saveGym(['dumbbell', 'cable']);
    await saveGym(['machine', 'dumbbell']);

    expect((await getGym())?.equipment).toEqual(['machine', 'dumbbell']);
    expect(await rowsOf('gym')).toHaveLength(1);
  });

  it('returns null when nothing is saved', async () => {
    expect(await getGym()).toBeNull();
  });

  it('keeps the old gym when saving a new one fails', async () => {
    await saveGym(['dumbbell', 'cable']);
    failStatements('INSERT INTO gym_equipment');

    await expect(saveGym(['machine'])).rejects.toThrow('disk full');

    expect((await getGym())?.equipment).toEqual(['dumbbell', 'cable']);
  });
});

describe('a gym that cannot be read', () => {
  it('reads as none, never as part of a gym, when one of its equipment rows is damaged, and can be replaced', async () => {
    await saveGym(['dumbbell']);
    await runSql("INSERT INTO gym_equipment (equipment, position) VALUES (x'00', 1)");

    expect(await getGym()).toBeNull();

    await saveGym(['machine']);
    expect((await getGym())?.equipment).toEqual(['machine']);
  });

  it('reads as none when its time is damaged', async () => {
    await saveGym(['dumbbell']);
    await runSql("UPDATE gym SET updated_at = x'00'");

    expect(await getGym()).toBeNull();
  });

  it.each([
    ['gym', 'updated_at'],
    ['gym_equipment', 'position'],
  ])('reads as none when its table is from an older version: %s without %s', async (table, column) => {
    await saveGym(['dumbbell']);
    await makeOutdated(table, column);

    expect(await getGym()).toBeNull();
  });

  it('fails to save a gym with no equipment, keeping what was there, when the equipment table is outdated', async () => {
    await saveGym(['dumbbell']);
    await makeOutdated('gym_equipment', 'position');

    await expect(saveGym([])).rejects.toThrow();

    expect(await rowsOf('gym_equipment')).toEqual([{ equipment: 'dumbbell' }]);
  });

  it('reads as none when storage fails', async () => {
    await saveGym(['dumbbell']);
    jest.spyOn(SQLiteDatabase.prototype, 'getAllAsync').mockRejectedValueOnce(new Error('disk error'));

    expect(await getGym()).toBeNull();
    expect((await getGym())?.equipment).toEqual(['dumbbell']);
  });
});
