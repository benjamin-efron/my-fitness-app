import { coverageRows } from './coverage';
import type { Exercise } from '@/data/exercises';

function exercise(id: string, name: string, primaryMuscles: string[], secondaryMuscles: string[] = []): Exercise {
  return { id, name, primaryMuscles, secondaryMuscles, equipment: [] };
}

const benchPress = exercise('bench', 'Bench Press', ['chest'], ['triceps', 'shoulders']);
const squat = exercise('squat', 'Squat', ['quads'], ['glutes']);
const dip = exercise('dip', 'Dip', ['triceps'], ['chest']);
const pushUp = exercise('push-up', 'Push-Up', ['chest'], ['triceps']);
const flye = exercise('flye', 'Cable Flye', ['chest']);
const curl = exercise('curl', 'Curl', ['biceps']);

function rowFor(rows: ReturnType<typeof coverageRows>, muscleGroup: string) {
  const row = rows.find((entry) => entry.muscleGroup === muscleGroup);
  if (!row) {
    throw new Error(`no coverage row for ${muscleGroup}`);
  }
  return row;
}

describe('coverageRows', () => {
  it('returns one uncovered row with no exercises for each of the 12 muscle groups when nothing is calibrated', () => {
    const rows = coverageRows(new Set(), [benchPress, squat]);

    expect(rows).toHaveLength(12);
    expect(new Set(rows.map((row) => row.muscleGroup)).size).toBe(12);
    for (const row of rows) {
      expect(row.covered).toBe(false);
      expect(row.direct).toEqual([]);
      expect(row.indirect).toEqual([]);
    }
  });

  it('lists only calibrated exercises, as direct where the group is a primary muscle and indirect where it is a secondary one', () => {
    const rows = coverageRows(new Set(['bench', 'dip']), [benchPress, squat, dip]);

    expect(rowFor(rows, 'chest').direct).toEqual([{ exerciseId: 'bench', name: 'Bench Press' }]);
    expect(rowFor(rows, 'chest').indirect).toEqual([{ exerciseId: 'dip', name: 'Dip' }]);
    expect(rowFor(rows, 'triceps').direct).toEqual([{ exerciseId: 'dip', name: 'Dip' }]);
    expect(rowFor(rows, 'triceps').indirect).toEqual([{ exerciseId: 'bench', name: 'Bench Press' }]);
    // Squat isn't calibrated, so it covers nothing.
    expect(rowFor(rows, 'quads').direct).toEqual([]);
    expect(rowFor(rows, 'glutes').indirect).toEqual([]);
  });

  it('counts a group as covered only when a calibrated exercise works it directly', () => {
    const rows = coverageRows(new Set(['bench']), [benchPress]);

    expect(rowFor(rows, 'chest').covered).toBe(true);
    expect(rowFor(rows, 'shoulders').covered).toBe(false);
    expect(rowFor(rows, 'calves').covered).toBe(false);
  });

  it('puts groups with no calibrated exercise first, then groups with only indirect ones, then the rest by fewest direct exercises, ties alphabetically', () => {
    // Direct: chest 2 (Bench Press, Push-Up), triceps 1 (Dip), biceps 1 (Curl).
    // Indirect only: shoulders (Bench Press).
    const rows = coverageRows(new Set(['bench', 'push-up', 'dip', 'curl']), [benchPress, pushUp, dip, curl]);

    expect(rows.map((row) => row.muscleGroup)).toEqual([
      'calves',
      'core',
      'forearms',
      'glutes',
      'hamstrings',
      'lats',
      'quads',
      'upper_back',
      'shoulders',
      'biceps',
      'triceps',
      'chest',
    ]);
  });

  it('orders exercises within a group alphabetically by name, whatever order the database lists them in', () => {
    const rows = coverageRows(new Set(['bench', 'push-up', 'flye']), [pushUp, benchPress, flye]);

    expect(rowFor(rows, 'chest').direct.map((entry) => entry.name)).toEqual(['Bench Press', 'Cable Flye', 'Push-Up']);
  });

  it('shows an exercise that lists a group as both a primary and a secondary muscle once, as direct', () => {
    const odd = exercise('odd', 'Odd Press', ['chest'], ['chest']);

    const rows = coverageRows(new Set(['odd']), [odd]);

    expect(rowFor(rows, 'chest').direct).toEqual([{ exerciseId: 'odd', name: 'Odd Press' }]);
    expect(rowFor(rows, 'chest').indirect).toEqual([]);
  });

  it('ignores calibrated ids that are not in the exercise database', () => {
    const rows = coverageRows(new Set(['bench', 'gone']), [benchPress]);

    expect(rowFor(rows, 'chest').direct.map((entry) => entry.exerciseId)).toEqual(['bench']);
  });
});
