import { EMPTY_FILTERS, applyExerciseFilters, sortByMuscleCountDesc, toggleInSet } from './exerciseFilters';
import type { ExerciseFilters } from './exerciseFilters';
import type { Exercise } from './exercises';

function exercise(id: string, primaryMuscles: string[], secondaryMuscles: string[], equipment: string[]): Exercise {
  return { id, name: id.replace(/-/g, ' '), primaryMuscles, secondaryMuscles, equipment };
}

const squat = exercise('back-squat', ['quads', 'glutes'], ['hamstrings', 'core'], ['barbell']);
const hipThrust = exercise('hip-thrust', ['glutes'], ['hamstrings'], ['barbell']);
const legCurl = exercise('leg-curl', ['hamstrings'], ['glutes'], ['machine']);
const curl = exercise('dumbbell-curl', ['biceps'], [], ['dumbbell']);

const all = [squat, hipThrust, legCurl, curl];

function filters(overrides: Partial<ExerciseFilters>): ExerciseFilters {
  return { ...EMPTY_FILTERS, ...overrides };
}

function ids(exercises: Exercise[]): string[] {
  return exercises.map((candidate) => candidate.id);
}

describe('applyExerciseFilters', () => {
  it('returns everything in the same order when no filter is active', () => {
    expect(ids(applyExerciseFilters(all, EMPTY_FILTERS))).toEqual(ids(all));
  });

  it('matches the search text against the name, ignoring case and surrounding spaces', () => {
    expect(ids(applyExerciseFilters(all, filters({ searchQuery: '  CURL ' })))).toEqual(['leg-curl', 'dumbbell-curl']);
  });

  it('keeps exercises that work any selected muscle group as primary or secondary', () => {
    const result = applyExerciseFilters(all, filters({ muscleGroups: new Set(['biceps', 'core']) }));
    expect(ids(result)).toEqual(['back-squat', 'dumbbell-curl']);
  });

  it('with one muscle group selected, puts primary matches first and keeps the incoming order within each half', () => {
    const result = applyExerciseFilters(all, filters({ muscleGroups: new Set(['hamstrings']) }));
    expect(ids(result)).toEqual(['leg-curl', 'back-squat', 'hip-thrust']);
  });

  it('with one muscle group selected and primaryTierFirst off, puts secondary matches first', () => {
    const result = applyExerciseFilters(
      all,
      filters({ muscleGroups: new Set(['hamstrings']), primaryTierFirst: false })
    );
    expect(ids(result)).toEqual(['back-squat', 'hip-thrust', 'leg-curl']);
  });

  it('keeps exercises that use any selected equipment, combined with the other filters', () => {
    const result = applyExerciseFilters(
      all,
      filters({ muscleGroups: new Set(['glutes', 'hamstrings']), equipment: new Set(['machine']) })
    );
    expect(ids(result)).toEqual(['leg-curl']);
  });
});

describe('sortByMuscleCountDesc', () => {
  it('orders by total muscles worked, most first, keeping ties in their original order', () => {
    expect(ids(sortByMuscleCountDesc([curl, hipThrust, legCurl, squat]))).toEqual([
      'back-squat',
      'hip-thrust',
      'leg-curl',
      'dumbbell-curl',
    ]);
  });
});

describe('toggleInSet', () => {
  it('adds a missing value and removes a present one without changing the original', () => {
    const start = new Set(['a']);
    expect([...toggleInSet(start, 'b')].sort()).toEqual(['a', 'b']);
    expect([...toggleInSet(start, 'a')]).toEqual([]);
    expect([...start]).toEqual(['a']);
  });
});
