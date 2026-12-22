import { dropEveryTable, withDatabase } from './database';
import { saveCalibration, getCalibration, getCalibrations } from './calibrationStorage';
import type { CalibrationResult } from './calibrationStorage';
import { replaceWithOlderShape } from '@/testing/database';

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
  await withDatabase(dropEveryTable);
  jest.restoreAllMocks();
  jest.useRealTimers();
});

/** Saves `result` with some of its columns set to raw SQL, for rows the app would never save itself. */
function storeRow(result: CalibrationResult, columns: Record<string, string> = {}) {
  const time = result.time;
  const values: Record<string, string> = {
    exercise_id: `'${result.exerciseId}'`,
    reps_completed: String(result.repsCompleted),
    weight_used: result.weightUsed === null ? 'NULL' : String(result.weightUsed),
    time_kind: `'${time.kind}'`,
    time_seconds: time.kind === 'precise' ? String(time.seconds) : 'NULL',
    time_bucket: time.kind === 'approximate' ? `'${time.bucket}'` : 'NULL',
    effort: String(result.effort),
    notes: `'${result.notes}'`,
    calibrated_at: `'${result.calibratedAt}'`,
    ...columns,
  };
  return withDatabase((db) =>
    db.execAsync(`INSERT INTO calibration (${Object.keys(values).join(', ')}) VALUES (${Object.values(values).join(', ')})`)
  );
}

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

  it('overwrites the previous result on a second save (re-calibration), keeping no history', async () => {
    await saveCalibration(precise);
    await saveCalibration({
      ...precise,
      repsCompleted: 12,
      time: { kind: 'approximate', bucket: 'long' },
    });

    const stored = await getCalibration(precise.exerciseId);

    expect(stored?.repsCompleted).toBe(12);
    expect(stored?.time).toEqual({ kind: 'approximate', bucket: 'long' });
    expect(await withDatabase((db) => db.getAllAsync('SELECT * FROM calibration'))).toHaveLength(1);
  });

  it('keeps a weight and a time with decimals', async () => {
    await saveCalibration({ ...precise, weightUsed: 22.5, time: { kind: 'precise', seconds: 41.3 } });

    expect(await getCalibration(precise.exerciseId)).toMatchObject({ weightUsed: 22.5, time: { kind: 'precise', seconds: 41.3 } });
  });
});

describe('no weight', () => {
  it('is kept as none', async () => {
    await saveCalibration({ ...precise, weightUsed: null });

    expect((await getCalibration(precise.exerciseId))?.weightUsed).toBeNull();
  });

  it('is what an older calibration saved as 0 means', async () => {
    await storeRow({ ...precise, weightUsed: 0 });

    expect(await getCalibration(precise.exerciseId)).toMatchObject({ weightUsed: null, repsCompleted: precise.repsCompleted });
  });
});

describe('damaged calibrations', () => {
  it.each([
    ['reps that are not a number', { reps_completed: "'eight'" }],
    ['weight that is not a number', { weight_used: "'heavy'" }],
    ['effort outside 1 to 5', { effort: '7' }],
    ['effort that is not a whole number', { effort: '2.5' }],
    ['notes that are not text', { notes: "X'03'" }],
    ['a precise time whose seconds are not a number', { time_seconds: "'fast'" }],
    ['an unknown time bucket', { time_kind: "'approximate'", time_seconds: 'NULL', time_bucket: "'huge'" }],
    ['a time of calibration that is not text', { calibrated_at: "X'00'" }],
  ])('reads %s as not calibrated', async (_label, columns) => {
    await storeRow(precise, columns);

    expect(await getCalibration(precise.exerciseId)).toBeNull();
  });

  it('reads as not calibrated, everywhere and without throwing, when the table has an older shape', async () => {
    await withDatabase((db) =>
      db.execAsync(
        `DROP TABLE calibration; CREATE TABLE calibration (exercise_id TEXT, result TEXT);
        INSERT INTO calibration VALUES ('${precise.exerciseId}', '${JSON.stringify(precise)}')`
      )
    );

    expect(await getCalibration(precise.exerciseId)).toBeNull();
    expect(await getCalibrations([precise.exerciseId, approximate.exerciseId])).toEqual(new Map());
  });

  it('still reads a calibration with every field in order', async () => {
    await storeRow(precise);

    expect(await getCalibration(precise.exerciseId)).toEqual(precise);
  });

  it('leaves only the damaged one out when reading several', async () => {
    await storeRow(precise, { weight_used: "'heavy'" });
    await saveCalibration(approximate);

    const found = await getCalibrations([precise.exerciseId, approximate.exerciseId]);

    expect([...found.keys()]).toEqual([approximate.exerciseId]);
    expect(await getCalibration(approximate.exerciseId)).toMatchObject({ repsCompleted: 10 });
  });

  it('can be replaced by calibrating again', async () => {
    await storeRow(precise, { weight_used: "'heavy'" });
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

  it('returns only the exercises asked for, in the order asked for', async () => {
    await saveCalibration(precise);
    await saveCalibration(approximate);
    await saveCalibration({ ...precise, exerciseId: 'squat' });

    const found = await getCalibrations(['squat', precise.exerciseId]);

    expect([...found.keys()]).toEqual(['squat', precise.exerciseId]);
  });
});

describe('a calibration table of an older shape with no exercise_id column', () => {
  it('reads as not calibrated, everywhere and without throwing', async () => {
    await saveCalibration(precise);
    await replaceWithOlderShape('calibration');

    expect(await getCalibration(precise.exerciseId)).toBeNull();
    expect(await getCalibrations([precise.exerciseId])).toEqual(new Map());
  });
});
