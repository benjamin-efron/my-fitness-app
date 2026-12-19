import { computeMuscleGroupTiers, computeTierProgress, MUSCLE_GROUPS, tierLabel, tierName } from './tiers';
import type { Exercise } from '@/data/exercises';
import type { ProgramExerciseTarget } from '@/data/programStorage';

function exercise(
  id: string,
  primaryMuscles: string[],
  secondaryMuscles: string[]
): Exercise {
  return { id, name: id, primaryMuscles, secondaryMuscles, equipment: [] };
}

function target(exerciseId: string, weeklySets: number): ProgramExerciseTarget {
  return { exerciseId, weeklySets, reps: null, weight: null, restSeconds: 90 };
}

function tierFor(
  result: ReturnType<typeof computeMuscleGroupTiers>,
  muscleGroup: string
) {
  const found = result.find((entry) => entry.muscleGroup === muscleGroup);
  if (!found) {
    throw new Error(`no tier entry for ${muscleGroup}`);
  }
  return found;
}

describe('computeMuscleGroupTiers', () => {
  it('returns all 12 muscle groups with no tier and 0 effective sets for an empty exercises list', () => {
    const result = computeMuscleGroupTiers([], []);

    expect(result).toHaveLength(12);
    expect(new Set(result.map((entry) => entry.muscleGroup))).toEqual(
      new Set(MUSCLE_GROUPS)
    );
    for (const entry of result) {
      expect(entry.direct).toBe(0);
      expect(entry.indirect).toBe(0);
      expect(entry.currentTier).toBe(0);
      expect(entry.effectiveSets).toBe(0);
      expect(entry.threshold).toBe(2);
      expect(entry.steps).toEqual([0, 0, 0, 0, 0]);
    }
  });

  it('puts 8 direct sets at tier 4, with nothing toward tier 5 yet (the issue #25 example)', () => {
    const exerciseDb = [exercise('direct-chest', ['chest'], [])];
    const chest = tierFor(computeMuscleGroupTiers([target('direct-chest', 8)], exerciseDb), 'chest');

    // Enters tier 4 at 8 effective sets; tier 5 needs 12.
    expect(chest.currentTier).toBe(4);
    expect(chest.effectiveSets).toBe(8);
    expect(chest.threshold).toBe(12);
    expect(chest.steps).toEqual([1, 1, 1, 1, 0]);
  });

  it.each([
    [0, 0],
    [1, 0],
    [2, 1],
    [3, 1],
    [4, 2],
    [6, 3],
    [8, 4],
    [11, 4],
    [12, 5],
    [20, 5],
  ])('puts %d direct sets at tier %d, using the research entry thresholds', (sets, tier) => {
    expect(computeTierProgress(sets, 0).currentTier).toBe(tier);
  });

  it('reaches tier 3 with 3 direct + 4 indirect sets, with nothing toward tier 4 yet (spec worked example)', () => {
    const exerciseDb = [
      exercise('direct-chest', ['chest'], []),
      exercise('indirect-chest', [], ['chest']),
    ];
    const exercises = [target('direct-chest', 3), target('indirect-chest', 4)];

    const result = computeMuscleGroupTiers(exercises, exerciseDb);
    const chest = tierFor(result, 'chest');

    // Tier 3 counts indirect sets at 0.75: 3 + 4*0.75 = 6, which enters
    // tier 3. Tier 4, also at 0.75, needs 8, so its step is empty.
    expect(chest.direct).toBe(3);
    expect(chest.indirect).toBe(4);
    expect(chest.currentTier).toBe(3);
    expect(chest.effectiveSets).toBe(6);
    expect(chest.threshold).toBe(8);
    expect(chest.steps).toEqual([1, 1, 1, 0, 0]);
  });

  it('stays at tier 2 with 1 direct + 6 indirect sets, since the 0.75 multiplier keeps it short of tier 3', () => {
    const exerciseDb = [
      exercise('direct-back', ['lats'], []),
      exercise('indirect-back', [], ['lats']),
    ];
    const exercises = [target('direct-back', 1), target('indirect-back', 6)];

    const result = computeMuscleGroupTiers(exercises, exerciseDb);
    const lats = tierFor(result, 'lats');

    // 1 + 6 = 7 enters tier 2 (4). Tier 3 counts 1 + 6*0.75 = 5.5, short of 6.
    expect(lats.currentTier).toBe(2);
    expect(lats.effectiveSets).toBe(5.5);
    expect(lats.threshold).toBe(6);
    // Tier 3's step goes from 4 to 6.
    expect(lats.steps).toEqual([1, 1, 0.75, 0, 0]);
  });

  it('shows a full bar at tier 5', () => {
    const exerciseDb = [exercise('direct-quads', ['quads'], [])];
    const quads = tierFor(computeMuscleGroupTiers([target('direct-quads', 12)], exerciseDb), 'quads');

    expect(quads.currentTier).toBe(5);
    expect(quads.effectiveSets).toBe(12);
    expect(quads.threshold).toBe(12);
    expect(quads.steps).toEqual([1, 1, 1, 1, 1]);
  });

  it('counts indirect sets at half for tier 5', () => {
    // 10 + 4*0.75 = 13 would be enough at tier 4's multiplier, but tier 5
    // counts 10 + 4*0.5 = 12, which is exactly enough.
    expect(computeTierProgress(10, 4).currentTier).toBe(5);
    // 10 + 3*0.5 = 11.5 is short of 12.
    const progress = computeTierProgress(10, 3);
    expect(progress.currentTier).toBe(4);
    expect(progress.effectiveSets).toBe(11.5);
    expect(progress.threshold).toBe(12);
  });

  it('ignores exercises entries whose exerciseId is not found in the exercise database', () => {
    const exerciseDb = [exercise('direct-chest', ['chest'], [])];
    const exercises = [target('direct-chest', 3), target('unknown-id', 10)];

    const result = computeMuscleGroupTiers(exercises, exerciseDb);
    const chest = tierFor(result, 'chest');

    // 3 enters tier 1 (2) but not tier 2 (4).
    expect(chest.direct).toBe(3);
    expect(chest.currentTier).toBe(1);
    expect(chest.effectiveSets).toBe(3);
  });
});

describe('computeTierProgress', () => {
  it('matches the tier reached by computeMuscleGroupTiers for the same direct/indirect pair (spec worked example)', () => {
    const progress = computeTierProgress(3, 4);

    expect(progress.currentTier).toBe(3);
    expect(progress.effectiveSets).toBe(6);
    expect(progress.threshold).toBe(8);
    expect(progress.steps).toEqual([1, 1, 1, 0, 0]);
  });

  it('returns no tier with 0 effective sets for a direct/indirect pair of 0/0', () => {
    const progress = computeTierProgress(0, 0);

    expect(progress.currentTier).toBe(0);
    expect(progress.effectiveSets).toBe(0);
    expect(progress.threshold).toBe(2);
    expect(progress.steps).toEqual([0, 0, 0, 0, 0]);
  });

  it('fills part of the first step before any tier is reached', () => {
    expect(computeTierProgress(1, 0).steps).toEqual([0.5, 0, 0, 0, 0]);
  });

  it('fills part of the step after the tier reached', () => {
    expect(computeTierProgress(3, 0).steps).toEqual([1, 0.5, 0, 0, 0]);
  });

  it("leaves the next step empty, not below empty, when indirect sets haven't reached it at its own multiplier", () => {
    // 5 indirect sets are 5 at tier 2, but 3.75 at tier 3, whose step starts at 4.
    const progress = computeTierProgress(0, 5);

    expect(progress.currentTier).toBe(2);
    expect(progress.effectiveSets).toBe(3.75);
    expect(progress.steps).toEqual([1, 1, 0, 0, 0]);
  });

  it('never shortens the bar when a set is added', () => {
    const length = (direct: number, indirect: number) =>
      computeTierProgress(direct, indirect).steps.reduce((sum, step) => sum + step, 0);

    for (let direct = 0; direct <= 13; direct += 1) {
      for (let indirect = 0; indirect <= 25; indirect += 1) {
        expect(length(direct + 1, indirect)).toBeGreaterThanOrEqual(length(direct, indirect));
        expect(length(direct, indirect + 1)).toBeGreaterThanOrEqual(length(direct, indirect));
      }
    }
  });
});

describe('tier names', () => {
  it('gives each tier its number and name, or says there is none yet', () => {
    expect(([0, 1, 2, 3, 4, 5] as const).map(tierLabel)).toEqual([
      'No tier yet',
      'Tier 1 · Health',
      'Tier 2 · Maintain',
      'Tier 3 · Baseline',
      'Tier 4 · Build',
      'Tier 5 · Grow',
    ]);
  });

  it('gives the name alone where there is little room', () => {
    expect(tierName(0)).toBe('No tier yet');
    expect(tierName(3)).toBe('Baseline');
  });
});
