import { SQLiteDatabase } from 'expo-sqlite';

import { saveCalibration, getCalibration, getCalibrations } from './calibrationStorage';
import type { CalibrationResult } from './calibrationStorage';
import { deleteEverything } from './database';
import { failStatements, makeOutdated, rowsOf, runSql } from '@/testing/database';
import { saveData } from '@/testing/savedData';

const precise: CalibrationResult = {
  exerciseId: 'barbell-bench-press',
  repsCompleted: 8,
  weightUsed: 135,
  time: { kind: 'precise', seconds: 42 },
  effort: 4,
  notes: 'felt good',
  calibratedAt: '2020-01-01T00:00:00.000Z',
};

const approximate: CalibrationResult = {
  exerciseId: 'pull-up',
  repsCompleted: 10,
  weightUsed: 0,
  time: { kind: 'approximate', bucket: 'moderate' },
  effort: 5,
  notes: '',
  calibratedAt: '2020-01-01T00:00:00.000Z',
};

afterEach(async () => {
  jest.restoreAllMocks();
  await deleteEverything();
});

describe('saveCalibration / getCalibration', () => {
  it('round-trips a result with a precise time value', async () => {
    await saveCalibration(precise);

    const stored = await getCalibration(precise.exerciseId);

    expect(stored?.time).toEqual({ kind: 'precise', seconds: 42 });
    expect(stored?.repsCompleted).toBe(8);
    expect(stored?.weightUsed).toBe(135);
    expect(stored?.effort).toBe(4);
    expect(stored?.notes).toBe('felt good');
  });

  it('round-trips a result with an approximate time value', async () => {
    await saveCalibration(approximate);

    const stored = await getCalibration(approximate.exerciseId);

    expect(stored?.time).toEqual({ kind: 'approximate', bucket: 'moderate' });
    expect(stored?.repsCompleted).toBe(10);
  });

  it('stamps calibratedAt with the current time on save, ignoring any caller-supplied value', async () => {
    jest.useFakeTimers().setSystemTime(new Date('2024-06-15T12:00:00.000Z'));

    await saveCalibration(precise);
    const stored = await getCalibration(precise.exerciseId);

    expect(stored?.calibratedAt).toBe('2024-06-15T12:00:00.000Z');

    jest.useRealTimers();
  });

  it('returns null for an exercise that has never been calibrated', async () => {
    const stored = await getCalibration('never-calibrated-exercise');

    expect(stored).toBeNull();
  });

  it('overwrites the previous result on a second save (re-calibration)', async () => {
    await saveCalibration(precise);
    await saveCalibration({
      ...precise,
      repsCompleted: 12,
      time: { kind: 'approximate', bucket: 'long' },
    });

    const stored = await getCalibration(precise.exerciseId);

    expect(stored?.repsCompleted).toBe(12);
    expect(stored?.time).toEqual({ kind: 'approximate', bucket: 'long' });
  });

  it('drops the seconds when a precise time is replaced by a rough one', async () => {
    await saveCalibration(precise);
    await saveCalibration({ ...precise, time: { kind: 'approximate', bucket: 'long' } });

    expect(await rowsOf('calibration')).toEqual([
      expect.objectContaining({ time_kind: 'approximate', time_seconds: null, time_bucket: 'long' }),
    ]);
  });

  it('keeps seconds and weights with a decimal', async () => {
    await saveCalibration({ ...precise, weightUsed: 62.5, time: { kind: 'precise', seconds: 41.5 } });

    expect(await getCalibration(precise.exerciseId)).toMatchObject({
      weightUsed: 62.5,
      time: { kind: 'precise', seconds: 41.5 },
    });
  });

  it('keeps the old result, and says so, when saving a new one fails', async () => {
    await saveCalibration(precise);
    failStatements('INSERT INTO calibration');

    await expect(saveCalibration({ ...precise, repsCompleted: 12 })).rejects.toThrow('disk full');

    expect((await getCalibration(precise.exerciseId))?.repsCompleted).toBe(8);
  });
});

describe('no weight', () => {
  it('is kept as none', async () => {
    await saveCalibration({ ...precise, weightUsed: null });

    expect((await getCalibration(precise.exerciseId))?.weightUsed).toBeNull();
  });

  it('saves a weight of 0 as none', async () => {
    await saveCalibration({ ...precise, weightUsed: 0 });

    expect((await getCalibration(precise.exerciseId))?.weightUsed).toBeNull();
  });
});

describe('damaged calibrations', () => {
  it.each([
    ['reps that are not a number', "reps_completed = x'00'"],
    ['weight that is not a number', "weight_used = 'heavy'"],
    ['effort outside 1 to 5', 'effort = 7'],
    ['notes that are not text', "notes = x'00'"],
    ['a precise time with seconds that are not a number', "time_seconds = 'ages'"],
    ['an unknown time bucket', "time_kind = 'approximate', time_seconds = NULL, time_bucket = 'huge'"],
    ['a date that is not text', "calibrated_at = x'00'"],
  ])('reads %s as not calibrated', async (_label, damage) => {
    await saveData({ calibrations: [precise] });
    await runSql(`UPDATE calibration SET ${damage}`);

    expect(await getCalibration(precise.exerciseId)).toBeNull();
    expect((await getCalibrations([precise.exerciseId])).size).toBe(0);
  });

  it('reads as not calibrated when storage itself fails', async () => {
    await saveCalibration(precise);
    jest.spyOn(SQLiteDatabase.prototype, 'getAllAsync').mockRejectedValue(new Error('disk error'));

    expect(await getCalibration(precise.exerciseId)).toBeNull();
    expect((await getCalibrations([precise.exerciseId])).size).toBe(0);
  });

  it('reads as not calibrated when its table is from an older version', async () => {
    await saveCalibration(precise);
    await makeOutdated('calibration', 'effort');

    expect(await getCalibration(precise.exerciseId)).toBeNull();
    expect((await getCalibrations([precise.exerciseId])).size).toBe(0);
  });

  it('leaves only the damaged one out when reading several', async () => {
    await saveData({ calibrations: [precise, approximate] });
    await runSql("UPDATE calibration SET notes = x'00' WHERE exercise_id = 'barbell-bench-press'");

    const found = await getCalibrations([precise.exerciseId, approximate.exerciseId]);

    expect([...found.keys()]).toEqual([approximate.exerciseId]);
  });

  it('can be replaced by calibrating again', async () => {
    await saveCalibration(precise);
    await runSql("UPDATE calibration SET notes = x'00'");
    await saveCalibration(precise);

    expect(await getCalibration(precise.exerciseId)).toMatchObject({ repsCompleted: 8, weightUsed: 135 });
  });
});

describe('getCalibrations', () => {
  it('returns the stored results by exercise id, leaving out exercises with none', async () => {
    await saveCalibration(precise);

    const found = await getCalibrations([precise.exerciseId, 'never-calibrated-exercise']);

    expect([...found.keys()]).toEqual([precise.exerciseId]);
    expect(found.get(precise.exerciseId)?.repsCompleted).toBe(precise.repsCompleted);
  });

  it("leaves out calibrations that weren't asked for", async () => {
    await saveData({ calibrations: [precise, approximate] });

    expect([...(await getCalibrations([precise.exerciseId])).keys()]).toEqual([precise.exerciseId]);
  });
});
