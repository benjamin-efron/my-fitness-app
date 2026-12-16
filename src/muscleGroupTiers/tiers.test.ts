import { computeExerciseDelta, computeMuscleGroupTiers, computeTierProgress, MUSCLE_GROUPS, tierLabel } from './tiers';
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
      expect(entry.fillFraction).toBe(0);
    }
  });

  it('puts 8 direct sets at tier 4, a third of the way to tier 5 (the issue #25 example)', () => {
    const exerciseDb = [exercise('direct-chest', ['chest'], [])];
    const chest = tierFor(computeMuscleGroupTiers([target('direct-chest', 8)], exerciseDb), 'chest');

    // Enters tier 4 at 8 effective sets; tier 5 needs 12.
    expect(chest.currentTier).toBe(4);
    expect(chest.effectiveSets).toBe(8);
    expect(chest.threshold).toBe(12);
    expect(chest.fillFraction).toBeCloseTo(0.6667, 4);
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

  it('reaches tier 3 with 3 direct + 4 indirect sets, three quarters of the way to tier 4 (spec worked example)', () => {
    const exerciseDb = [
      exercise('direct-chest', ['chest'], []),
      exercise('indirect-chest', [], ['chest']),
    ];
    const exercises = [target('direct-chest', 3), target('indirect-chest', 4)];

    const result = computeMuscleGroupTiers(exercises, exerciseDb);
    const chest = tierFor(result, 'chest');

    // Tier 3 counts indirect sets at 0.75: 3 + 4*0.75 = 6, which enters
    // tier 3. Tier 4, also at 0.75, needs 8, so the bar is 6/8 full.
    expect(chest.direct).toBe(3);
    expect(chest.indirect).toBe(4);
    expect(chest.currentTier).toBe(3);
    expect(chest.effectiveSets).toBe(6);
    expect(chest.threshold).toBe(8);
    expect(chest.fillFraction).toBe(0.75);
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
    expect(lats.fillFraction).toBeCloseTo(0.9167, 4);
  });

  it('shows a full bar at tier 5', () => {
    const exerciseDb = [exercise('direct-quads', ['quads'], [])];
    const quads = tierFor(computeMuscleGroupTiers([target('direct-quads', 12)], exerciseDb), 'quads');

    expect(quads.currentTier).toBe(5);
    expect(quads.effectiveSets).toBe(12);
    expect(quads.threshold).toBe(12);
    expect(quads.fillFraction).toBe(1);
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
    expect(progress.fillFraction).toBe(0.75);
  });

  it('returns no tier with 0 effective sets for a direct/indirect pair of 0/0', () => {
    const progress = computeTierProgress(0, 0);

    expect(progress.currentTier).toBe(0);
    expect(progress.effectiveSets).toBe(0);
    expect(progress.threshold).toBe(2);
    expect(progress.fillFraction).toBe(0);
  });
});

describe('tierLabel', () => {
  it('says "No tier yet" for tier 0 and "Tier N" otherwise', () => {
    expect(tierLabel(0)).toBe('No tier yet');
    expect(tierLabel(1)).toBe('Tier 1');
    expect(tierLabel(5)).toBe('Tier 5');
  });
});

describe('computeExerciseDelta', () => {
  it('attributes weeklySets as a direct delta to every primary muscle group', () => {
    const delta = computeExerciseDelta(exercise('bench-press', ['chest'], []), 4);

    expect(delta).toEqual({ chest: { direct: 4, indirect: 0 } });
  });

  it('attributes weeklySets as an indirect delta to every secondary muscle group', () => {
    const delta = computeExerciseDelta(exercise('bench-press', [], ['triceps']), 4);

    expect(delta).toEqual({ triceps: { direct: 0, indirect: 4 } });
  });

  it('attributes both direct and indirect deltas at once for an exercise touching several groups', () => {
    const delta = computeExerciseDelta(exercise('bench-press', ['chest'], ['triceps', 'shoulders']), 5);

    expect(delta).toEqual({
      chest: { direct: 5, indirect: 0 },
      triceps: { direct: 0, indirect: 5 },
      shoulders: { direct: 0, indirect: 5 },
    });
  });

  it('sums both contributions when the same group appears as both primary and secondary', () => {
    const delta = computeExerciseDelta(exercise('good-morning', ['hamstrings'], ['hamstrings']), 3);

    expect(delta).toEqual({ hamstrings: { direct: 3, indirect: 3 } });
  });

  it('ignores a muscle name that is not one of the 12 tracked groups', () => {
    const delta = computeExerciseDelta(exercise('exotic-move', ['not_a_tracked_group'], []), 4);

    expect(delta).toEqual({});
  });

  it('produces an all-zero delta for a weeklySets of 0 (TierBar renders no visible extension for it)', () => {
    const delta = computeExerciseDelta(exercise('bench-press', ['chest'], []), 0);

    expect(delta).toEqual({ chest: { direct: 0, indirect: 0 } });
  });
});
