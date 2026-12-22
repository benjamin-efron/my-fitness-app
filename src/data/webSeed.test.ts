import { Platform } from 'react-native';

import { clearAllData } from './debugData';
import { getProgram } from './programStorage';
import type { Program } from './programStorage';
import { seedSavedData } from './seed';
import { applyWebSeed } from './webSeed';
import { failNext } from '@/testing/database';

const program: Program = {
  exercises: [{ exerciseId: 'bench', weeklySets: 6, reps: 10, weight: 135, restSeconds: 90 }],
  days: [{ exercises: [{ exerciseId: 'bench', sets: 3 }] }],
  warmupExerciseIds: [],
  updatedAt: '2026-11-02T08:00:00.000Z',
};

/** Waits until every database task asked for so far has finished, failed or not. */
function waitForQueue() {
  return getProgram().catch(() => null);
}

/** A stand-in for the browser's localStorage, which Jest doesn't have. */
function fakeLocalStorage(items: Record<string, string>) {
  const stored = new Map(Object.entries(items));
  const storage = {
    getItem: (key: string) => stored.get(key) ?? null,
    removeItem: (key: string) => void stored.delete(key),
    setItem: (key: string, value: string) => void stored.set(key, value),
  };
  Object.defineProperty(globalThis, 'localStorage', { value: storage, configurable: true });
  return stored;
}

afterEach(async () => {
  jest.restoreAllMocks();
  delete (globalThis as { localStorage?: unknown }).localStorage;
  await clearAllData();
});

describe('applyWebSeed', () => {
  it('on web, saves the sample data left under seed, replacing what was saved, and removes it', async () => {
    jest.replaceProperty(Platform, 'OS', 'web');
    await seedSavedData({ program: { ...program, warmupExerciseIds: ['cat_cow'] } });
    const stored = fakeLocalStorage({ seed: JSON.stringify({ program }), other: 'kept' });

    applyWebSeed();

    expect(await getProgram()).toEqual(program);
    expect([...stored.keys()]).toEqual(['other']);
  });

  it('on web, does nothing when no sample data was left', async () => {
    jest.replaceProperty(Platform, 'OS', 'web');
    await seedSavedData({ program });
    fakeLocalStorage({});

    applyWebSeed();

    expect(await getProgram()).toEqual(program);
  });

  it("on web, says so and saves nothing when the sample data isn't JSON", async () => {
    jest.replaceProperty(Platform, 'OS', 'web');
    const error = jest.spyOn(console, 'error').mockImplementation(() => {});
    await seedSavedData({ program });
    const stored = fakeLocalStorage({ seed: '{not json' });

    applyWebSeed();

    expect(await getProgram()).toEqual(program);
    expect(stored.has('seed')).toBe(false);
    expect(error).toHaveBeenCalledTimes(1);
  });

  it("on web, says so when the sample data can't be saved, so a screenshot fails", async () => {
    jest.replaceProperty(Platform, 'OS', 'web');
    const error = jest.spyOn(console, 'error').mockImplementation(() => {});
    fakeLocalStorage({ seed: JSON.stringify({ program }) });
    // Saving sample data starts by listing the tables to drop.
    await failNext('getAllAsync');

    applyWebSeed();

    await waitForQueue();
    expect(error).toHaveBeenCalledTimes(1);
  });

  it('on iOS, does nothing, even with sample data left', async () => {
    jest.replaceProperty(Platform, 'OS', 'ios');
    const stored = fakeLocalStorage({ seed: JSON.stringify({ program }) });

    applyWebSeed();

    expect(await getProgram()).toBeNull();
    expect(stored.has('seed')).toBe(true);
  });
});
