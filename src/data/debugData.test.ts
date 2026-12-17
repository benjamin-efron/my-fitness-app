import AsyncStorage from '@react-native-async-storage/async-storage';

import { clearAllData, clearSavedData, DATA_KINDS, summarizeSavedData } from './debugData';
import type { DataKind } from './debugData';

jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock')
);

// Thursday, December 10, 2026, in the week that starts on Monday, December 7.
const now = new Date(2026, 11, 10, 12);

const calibration = (exerciseId: string) => ({
  exerciseId,
  repsCompleted: 10,
  weightUsed: 100,
  time: { kind: 'precise', seconds: 40 },
  effort: 3,
  notes: '',
  calibratedAt: '2026-12-01T00:00:00.000Z',
});

const program = {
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

const currentWorkout = {
  dayNumber: 2,
  startedAt: '2026-12-10T17:00:00.000Z',
  exercises: [{ ...exercise, plannedSets: 1, sets: [{ reps: 10, weight: 135, done: false }] }],
};

const finished = (finishedAt: string) => ({
  dayNumber: 1,
  startedAt: finishedAt,
  finishedAt,
  exercises: [exercise],
});

const lightWeek = {
  weekStart: '2026-12-07',
  kind: 'light',
  days: [{ exercises: [{ exerciseId: 'bench', sets: 3 }] }],
  sessions: 1,
  updatedAt: now.toISOString(),
};

const gym = { equipment: ['dumbbell', 'cable', 'machine'], updatedAt: '2026-12-01T00:00:00.000Z' };

/** One of everything, plus a key the app doesn't know about. */
async function storeEverything() {
  await AsyncStorage.multiSet([
    ['calibration:bench', JSON.stringify(calibration('bench'))],
    ['calibration:row', JSON.stringify(calibration('row'))],
    ['program', JSON.stringify(program)],
    ['week', JSON.stringify(lightWeek)],
    ['currentWorkout', JSON.stringify(currentWorkout)],
    ['workouts', JSON.stringify([finished('2026-12-07T18:00:00.000Z'), finished('2026-12-09T18:00:00.000Z')])],
    ['gym', JSON.stringify(gym)],
    ['somethingElse', JSON.stringify('left over')],
  ]);
}

async function storedKeys(): Promise<string[]> {
  return [...(await AsyncStorage.getAllKeys())].sort();
}

afterEach(async () => {
  await AsyncStorage.clear();
});

describe('DATA_KINDS', () => {
  it('lists every kind of saved data once, in the order the debug screen shows them', () => {
    expect(DATA_KINDS.map((kind) => kind.kind)).toEqual([
      'currentWorkout',
      'workouts',
      'week',
      'calibration',
      'program',
      'gym',
    ]);
  });
});

describe('summarizeSavedData', () => {
  it('says nothing is saved for every kind on a fresh install', async () => {
    expect(await summarizeSavedData(now)).toEqual({
      currentWorkout: null,
      workouts: null,
      week: null,
      calibration: null,
      program: null,
      gym: null,
    });
  });

  it('describes what is saved for each kind', async () => {
    await storeEverything();

    expect(await summarizeSavedData(now)).toEqual({
      currentWorkout: 'Day 2, not finished',
      workouts: '2 finished workouts',
      week: 'Light week, for this week',
      calibration: '2 exercises calibrated',
      program: '2 exercises on 3 days',
      gym: '3 kinds of equipment',
    });
  });

  it('uses the singular for one of something, and leaves days out of a program not split into days', async () => {
    await AsyncStorage.multiSet([
      ['calibration:bench', JSON.stringify(calibration('bench'))],
      ['program', JSON.stringify({ ...program, exercises: program.exercises.slice(0, 1), days: [] })],
      ['workouts', JSON.stringify([finished('2026-12-07T18:00:00.000Z')])],
      ['gym', JSON.stringify({ ...gym, equipment: ['dumbbell'] })],
    ]);

    const summary = await summarizeSavedData(now);

    expect(summary.calibration).toBe('1 exercise calibrated');
    expect(summary.program).toBe('1 exercise');
    expect(summary.workouts).toBe('1 finished workout');
    expect(summary.gym).toBe('1 kind of equipment');
  });

  it('describes a big week, and a gym with nothing ticked', async () => {
    await AsyncStorage.multiSet([
      ['week', JSON.stringify({ ...lightWeek, kind: 'big', sessions: undefined, pushedGroups: ['chest'] })],
      ['gym', JSON.stringify({ ...gym, equipment: [] })],
    ]);

    const summary = await summarizeSavedData(now);

    expect(summary.week).toBe('Big week, for this week');
    expect(summary.gym).toBe('Bodyweight only');
  });

  it('says a week saved for an earlier week is not in use, rather than nothing saved', async () => {
    await AsyncStorage.setItem('week', JSON.stringify({ ...lightWeek, weekStart: '2026-11-30' }));

    expect((await summarizeSavedData(now)).week).toBe('Saved, but not in use this week');
  });

  it("says something is saved but can't be read, without throwing, when a key holds text that isn't JSON", async () => {
    await AsyncStorage.multiSet([
      ['program', '{not json'],
      ['currentWorkout', '{not json'],
      ['workouts', '{not json'],
      ['gym', '{not json'],
    ]);

    const summary = await summarizeSavedData(now);

    expect(summary.program).toBe("Saved, but can't be read");
    expect(summary.currentWorkout).toBe("Saved, but can't be read");
    expect(summary.workouts).toBe("Saved, but can't be read");
    expect(summary.gym).toBe("Saved, but can't be read");
  });

  it("counts only calibrations that can be read, and says how many can't be", async () => {
    await AsyncStorage.multiSet([
      ['calibration:bench', JSON.stringify(calibration('bench'))],
      ['calibration:row', JSON.stringify(calibration('row'))],
      ['calibration:squat', '{not json'],
    ]);

    expect((await summarizeSavedData(now)).calibration).toBe("2 exercises calibrated, 1 can't be read");
  });

  it("says calibration is saved but can't be read when no calibration can be", async () => {
    await AsyncStorage.multiSet([
      ['calibration:squat', '{not json'],
      ['calibration:row', JSON.stringify({ notes: 'no exercise id' })],
    ]);

    expect((await summarizeSavedData(now)).calibration).toBe("Saved, but can't be read");
  });

  it('counts a calibration the app would ignore as one that can\'t be read', async () => {
    await AsyncStorage.multiSet([
      ['calibration:bench', JSON.stringify(calibration('bench'))],
      ['calibration:row', JSON.stringify({ exerciseId: 'row', notes: 'nothing else' })],
    ]);

    expect((await summarizeSavedData(now)).calibration).toBe("1 exercise calibrated, 1 can't be read");
  });

  it('says a week key holding text that is not JSON is not in use', async () => {
    await AsyncStorage.setItem('week', '{not json');

    expect((await summarizeSavedData(now)).week).toBe('Saved, but not in use this week');
  });

  it("says a program saved without a list of exercises can't be read", async () => {
    await AsyncStorage.setItem('program', JSON.stringify({ updatedAt: '2026-12-01T00:00:00.000Z' }));

    expect((await summarizeSavedData(now)).program).toBe("Saved, but can't be read");
  });
});

describe('clearSavedData', () => {
  const keysOf: Record<DataKind, string[]> = {
    currentWorkout: ['currentWorkout'],
    workouts: ['workouts'],
    week: ['week'],
    calibration: ['calibration:bench', 'calibration:row'],
    program: ['program'],
    gym: ['gym'],
  };
  const everyKey = [...Object.values(keysOf).flat(), 'somethingElse'].sort();

  it.each(Object.keys(keysOf) as DataKind[])('clearing %s removes only its own keys', async (kind) => {
    await storeEverything();

    await clearSavedData(kind);

    expect(await storedKeys()).toEqual(everyKey.filter((key) => !keysOf[kind].includes(key)));
  });

  it('reports nothing saved for a kind once it is cleared', async () => {
    await storeEverything();

    await clearSavedData('calibration');

    const summary = await summarizeSavedData(now);
    expect(summary.calibration).toBeNull();
    expect(summary.program).toBe('2 exercises on 3 days');
  });

  it('does nothing, without throwing, when the kind has nothing saved', async () => {
    await AsyncStorage.setItem('program', JSON.stringify(program));

    await clearSavedData('calibration');

    expect(await storedKeys()).toEqual(['program']);
  });
});

describe('clearAllData', () => {
  it("removes every key, including ones the app doesn't know about", async () => {
    await storeEverything();

    await clearAllData();

    expect(await storedKeys()).toEqual([]);
  });
});
