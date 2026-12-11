import AsyncStorage from '@react-native-async-storage/async-storage';

import { getGym, saveGym } from './gymStorage';

jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock')
);

afterEach(async () => {
  await AsyncStorage.clear();
  jest.useRealTimers();
});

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

  it('writes only the gym key', async () => {
    await AsyncStorage.setItem('program', '{"exercises":[]}');

    await saveGym(['machine']);

    expect((await AsyncStorage.getAllKeys()).slice().sort()).toEqual(['gym', 'program']);
    expect(await AsyncStorage.getItem('program')).toBe('{"exercises":[]}');
  });

  it('returns null when nothing is saved', async () => {
    expect(await getGym()).toBeNull();
  });

  it.each([
    ['text that is not JSON', '{not json'],
    ['a list', '["dumbbell"]'],
    ['an object without equipment', '{"updatedAt":"2026-12-11T00:00:00.000Z"}'],
    ['equipment that is not a list', '{"equipment":"dumbbell","updatedAt":"2026-12-11T00:00:00.000Z"}'],
    ['an equipment list holding a number', '{"equipment":["dumbbell",3],"updatedAt":"2026-12-11T00:00:00.000Z"}'],
    ['no updatedAt', '{"equipment":["dumbbell"]}'],
    ['null', 'null'],
  ])('returns null, never part of a gym, when the saved value is %s', async (_, raw) => {
    await AsyncStorage.setItem('gym', raw);

    expect(await getGym()).toBeNull();
  });
});
