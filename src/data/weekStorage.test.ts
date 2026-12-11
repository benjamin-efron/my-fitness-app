import AsyncStorage from '@react-native-async-storage/async-storage';

import { clearWeek, getWeek, saveWeek } from './weekStorage';

jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock')
);

// Thursday, December 10, 2026, at midday local time, in the week that starts
// on Monday, December 7.
const now = new Date(2026, 11, 10, 12);
const monday = new Date(2026, 11, 7).toISOString();
const lastMonday = new Date(2026, 10, 30).toISOString();

const days = [{ exercises: [{ exerciseId: 'bench', sets: 3 }] }, { exercises: [{ exerciseId: 'pull', sets: 2 }] }];

async function stored(): Promise<unknown> {
  const raw = await AsyncStorage.getItem('week');
  return raw === null ? null : JSON.parse(raw);
}

async function store(value: unknown) {
  await AsyncStorage.setItem('week', typeof value === 'string' ? value : JSON.stringify(value));
}

const lightWeek = { weekStart: monday, kind: 'light', days, sessions: 2, updatedAt: now.toISOString() };

describe('weekStorage', () => {
  afterEach(async () => {
    await AsyncStorage.clear();
  });

  it('saves a light week for this week, stamped with this week’s Monday at local midnight', async () => {
    const saved = await saveWeek({ kind: 'light', days, sessions: 2 }, now);

    expect(saved).toEqual(lightWeek);
    expect(await stored()).toEqual(lightWeek);
  });

  it('saves a big week with its pushed groups and no sessions', async () => {
    await saveWeek({ kind: 'big', days, pushedGroups: ['chest', 'lats'] }, now);

    expect(await stored()).toEqual({
      weekStart: monday,
      kind: 'big',
      days,
      pushedGroups: ['chest', 'lats'],
      updatedAt: now.toISOString(),
    });
  });

  it('reads back a week saved this week', async () => {
    await saveWeek({ kind: 'light', days, sessions: 2 }, now);

    expect(await getWeek(new Date(2026, 11, 13, 23, 59))).toEqual(lightWeek);
  });

  it('reads a week saved last week as none', async () => {
    await saveWeek({ kind: 'light', days, sessions: 2 }, new Date(2026, 11, 3, 12));

    expect(await getWeek(new Date(2026, 11, 7, 0, 1))).toBeNull();
    expect(await getWeek(now)).toBeNull();
  });

  it('reads nothing saved as none', async () => {
    expect(await getWeek(now)).toBeNull();
  });

  it('replaces the saved week', async () => {
    await saveWeek({ kind: 'light', days, sessions: 2 }, now);
    await saveWeek({ kind: 'big', days, pushedGroups: ['chest'] }, now);

    expect(await getWeek(now)).toMatchObject({ kind: 'big', pushedGroups: ['chest'] });
  });

  it('clearWeek removes the saved week', async () => {
    await saveWeek({ kind: 'light', days, sessions: 2 }, now);
    await clearWeek();

    expect(await AsyncStorage.getItem('week')).toBeNull();
    expect(await getWeek(now)).toBeNull();
  });

  it.each([
    ['text that is not JSON', 'not json'],
    ['a list', [lightWeek]],
    ['an unknown kind', { ...lightWeek, kind: 'huge' }],
    ['a weekStart that is not a time', { ...lightWeek, weekStart: 'Monday' }],
    ['a missing updatedAt', { ...lightWeek, updatedAt: undefined }],
    ['days that are not a list', { ...lightWeek, days: {} }],
    ['a day entry with 0 sets', { ...lightWeek, days: [{ exercises: [{ exerciseId: 'bench', sets: 0 }] }] }],
    ['a day entry with part of a set', { ...lightWeek, days: [{ exercises: [{ exerciseId: 'bench', sets: 1.5 }] }] }],
    ['a day entry with no exercise id', { ...lightWeek, days: [{ exercises: [{ sets: 2 }] }] }],
    ['a day without an exercise list', { ...lightWeek, days: [{}] }],
    ['sessions that are not a whole number', { ...lightWeek, sessions: 'two' }],
    ['pushed groups that are not names', { ...lightWeek, kind: 'big', sessions: undefined, pushedGroups: [1] }],
  ])('reads %s as none', async (_, value) => {
    await store(value);

    expect(await getWeek(now)).toBeNull();
  });

  it('reads a week last week saved with last week’s Monday as none even when otherwise fine', async () => {
    await store({ ...lightWeek, weekStart: lastMonday });

    expect(await getWeek(now)).toBeNull();
  });
});
