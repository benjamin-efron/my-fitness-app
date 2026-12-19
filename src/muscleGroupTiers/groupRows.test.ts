import { effectiveLine, groupRows, setsLine } from './groupRows';
import type { Exercise } from '@/data/exercises';
import type { ProgramExerciseTarget } from '@/data/programStorage';

function exercise(id: string, name: string, primaryMuscles: string[], secondaryMuscles: string[] = []): Exercise {
  return { id, name, primaryMuscles, secondaryMuscles, equipment: [] };
}

function target(exerciseId: string, weeklySets: number): ProgramExerciseTarget {
  return { exerciseId, weeklySets, reps: null, weight: null, restSeconds: 90 };
}

const benchPress = exercise('bench', 'Bench Press', ['chest'], ['triceps']);
const squat = exercise('squat', 'Squat', ['quads']);
const dip = exercise('dip', 'Dip', ['triceps'], ['chest']);
const pushUp = exercise('push-up', 'Push-Up', ['chest'], ['triceps', 'shoulders']);
const flye = exercise('flye', 'Cable Flye', ['chest']);

function rowFor(rows: ReturnType<typeof groupRows>, muscleGroup: string) {
  const row = rows.find((entry) => entry.muscleGroup === muscleGroup);
  if (!row) {
    throw new Error(`no row for ${muscleGroup}`);
  }
  return row;
}

describe('groupRows', () => {
  it('returns one row for each of the 12 muscle groups, even for an empty program', () => {
    const rows = groupRows([], []);

    expect(rows).toHaveLength(12);
    expect(new Set(rows.map((row) => row.muscleGroup)).size).toBe(12);
    for (const row of rows) {
      expect(row.currentTier).toBe(0);
      expect(row.effectiveSets).toBe(0);
      expect(row.sources).toEqual([]);
    }
  });

  it('puts groups with no sets first alphabetically, then the rest by tier and effective sets ascending', () => {
    const rows = groupRows([target('bench', 6), target('squat', 2)], [benchPress, squat]);

    expect(rows.map((row) => row.muscleGroup)).toEqual([
      'biceps',
      'calves',
      'core',
      'forearms',
      'glutes',
      'hamstrings',
      'lats',
      'shoulders',
      'upper_back',
      'quads',
      'triceps',
      'chest',
    ]);
    expect(rowFor(rows, 'quads').currentTier).toBe(1);
    expect(rowFor(rows, 'triceps').currentTier).toBe(2);
    expect(rowFor(rows, 'chest').currentTier).toBe(3);
  });

  it('orders two groups at the same tier by effective sets, fewest first, even when their names would put them the other way', () => {
    // Both reach tier 1: quads with 2 effective sets, biceps with 3.
    const curl = exercise('curl', 'Curl', ['biceps']);
    const rows = groupRows([target('squat', 2), target('curl', 3)], [squat, curl]);

    expect(rows.map((row) => row.muscleGroup).slice(-2)).toEqual(['quads', 'biceps']);
  });

  it('reports the tier numbers from the tier calculation, with the effective sets the next tier takes', () => {
    // 3 direct + 4 indirect: the spec's worked example, tier 3 with 6 of tier 4's 8.
    const rows = groupRows([target('bench', 3), target('dip', 4)], [benchPress, dip]);
    const chest = rowFor(rows, 'chest');

    expect(chest.direct).toBe(3);
    expect(chest.indirect).toBe(4);
    expect(chest.currentTier).toBe(3);
    expect(chest.effectiveSets).toBe(6);
    expect(chest.threshold).toBe(8);
  });

  it('lists the exercises that give a group its sets, direct before indirect, marking the indirect ones', () => {
    const rows = groupRows([target('dip', 4), target('bench', 3)], [benchPress, dip]);

    expect(rowFor(rows, 'chest').sources).toEqual([
      { exerciseId: 'bench', name: 'Bench Press', weeklySets: 3, indirect: false },
      { exerciseId: 'dip', name: 'Dip', weeklySets: 4, indirect: true },
    ]);
    expect(rowFor(rows, 'triceps').sources).toEqual([
      { exerciseId: 'dip', name: 'Dip', weeklySets: 4, indirect: false },
      { exerciseId: 'bench', name: 'Bench Press', weeklySets: 3, indirect: true },
    ]);
  });

  it('orders exercises of the same kind by weekly sets, most first, then by their order in the program', () => {
    // Push-Up and Cable Flye tie on 2 sets; Push-Up comes first in the program.
    const rows = groupRows(
      [target('push-up', 2), target('bench', 5), target('flye', 2)],
      [benchPress, pushUp, flye]
    );

    expect(rowFor(rows, 'chest').sources.map((source) => source.name)).toEqual(['Bench Press', 'Push-Up', 'Cable Flye']);
  });

  it('leaves out program entries whose exercise is not in the exercise database', () => {
    const rows = groupRows([target('bench', 6), target('missing', 10)], [benchPress]);

    expect(rowFor(rows, 'chest').sources.map((source) => source.exerciseId)).toEqual(['bench']);
    expect(rowFor(rows, 'chest').effectiveSets).toBe(6);
  });
});

describe('effectiveLine', () => {
  const pullUp = exercise('pull-up', 'Pull-Up', [], ['quads']);

  it('counts progress the way the next tier counts it', () => {
    // 5 indirect sets reach tier 2, and count as 3.75 toward tier 3.
    const rows = groupRows([target('pull-up', 5)], [pullUp]);

    expect(effectiveLine(rowFor(rows, 'quads'))).toBe('3.75 of 6 effective sets toward Baseline');
  });

  it('counts toward the first tier with no sets', () => {
    expect(effectiveLine(rowFor(groupRows([], []), 'quads'))).toBe('0 of 2 effective sets toward Health');
  });

  it('rounds to two decimals', () => {
    const rows = groupRows([target('squat', 0.1), target('squat', 0.2)], [squat]);

    expect(effectiveLine(rowFor(rows, 'quads'))).toBe('0.3 of 2 effective sets toward Health');
  });

  it('has nothing to count toward at tier 5', () => {
    const rows = groupRows([target('squat', 13)], [squat]);

    expect(effectiveLine(rowFor(rows, 'quads'))).toBe('13 effective sets, at the top tier');
  });
});

describe('setsLine', () => {
  it.each([
    [0, 0, 'No sets yet'],
    [1, 0, '1 direct set'],
    [0, 4, '4 indirect sets'],
    [6, 4, '6 direct + 4 indirect sets'],
    [0.1 + 0.2, 0, '0.3 direct sets'],
  ])('describes %d direct and %d indirect sets', (direct, indirect, line) => {
    expect(setsLine({ direct, indirect })).toBe(line);
  });
});
