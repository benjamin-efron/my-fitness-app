import AsyncStorage from '@react-native-async-storage/async-storage';
import { saveCalibration, getCalibration, getCalibrations } from './calibrationStorage';
import type { CalibrationResult } from './calibrationStorage';

// jest.mock calls are hoisted above imports by the babel-jest transform,
// so this runs before `./calibrationStorage` (and its AsyncStorage
// import) is evaluated despite the source-order position here.
jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock')
);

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
  await AsyncStorage.clear();
  jest.restoreAllMocks();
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
});

describe('no weight', () => {
  it('is kept as none', async () => {
    await saveCalibration({ ...precise, weightUsed: null });

    expect((await getCalibration(precise.exerciseId))?.weightUsed).toBeNull();
  });

  it('is what an older calibration saved as 0 means', async () => {
    await AsyncStorage.setItem(`calibration:${precise.exerciseId}`, JSON.stringify({ ...precise, weightUsed: 0 }));

    expect(await getCalibration(precise.exerciseId)).toMatchObject({ weightUsed: null, repsCompleted: precise.repsCompleted });
  });
});

describe('damaged calibrations', () => {
  const key = `calibration:${precise.exerciseId}`;

  it.each([
    ['text that is not JSON', '{not json'],
    ['JSON null', 'null'],
    ['a number', '42'],
    ['an array', '[]'],
    ['an object missing fields', '{}'],
    ['reps that are not a number', JSON.stringify({ ...precise, repsCompleted: '8' })],
    ['weight that is not a number', JSON.stringify({ ...precise, weightUsed: '135' })],
    ['effort outside 1 to 5', JSON.stringify({ ...precise, effort: 7 })],
    ['notes that are not text', JSON.stringify({ ...precise, notes: 3 })],
    ['no time', JSON.stringify({ ...precise, time: undefined })],
    ['a precise time with no seconds', JSON.stringify({ ...precise, time: { kind: 'precise' } })],
    ['an unknown time bucket', JSON.stringify({ ...precise, time: { kind: 'approximate', bucket: 'huge' } })],
    ['an unknown kind of time', JSON.stringify({ ...precise, time: { kind: 'sundial', seconds: 4 } })],
  ])('reads %s as not calibrated', async (_label, raw) => {
    await AsyncStorage.setItem(key, raw);

    expect(await getCalibration(precise.exerciseId)).toBeNull();
  });

  it('reads as not calibrated when storage itself fails', async () => {
    jest.spyOn(AsyncStorage, 'getItem').mockRejectedValueOnce(new Error('disk error'));

    expect(await getCalibration(precise.exerciseId)).toBeNull();
  });

  it('still reads a calibration with every field in order', async () => {
    await AsyncStorage.setItem(key, JSON.stringify(precise));

    expect(await getCalibration(precise.exerciseId)).toEqual(precise);
  });

  it('leaves only the damaged one out when reading several', async () => {
    await AsyncStorage.setItem(key, '{not json');
    await saveCalibration(approximate);

    const found = await getCalibrations([precise.exerciseId, approximate.exerciseId]);

    expect([...found.keys()]).toEqual([approximate.exerciseId]);
  });

  it('can be replaced by calibrating again', async () => {
    await AsyncStorage.setItem(key, '{not json');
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
});
