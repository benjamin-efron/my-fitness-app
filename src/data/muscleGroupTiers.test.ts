import { computeExerciseDelta, computeMuscleGroupTiers, computeTierProgress, MUSCLE_GROUPS } from './muscleGroupTiers';
import type { Exercise } from './exercises';
import type { ProgramExerciseTarget } from './programStorage';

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
  it('returns all 12 muscle groups at tier 1 with 0 effective sets for an empty exercises list', () => {
    const result = computeMuscleGroupTiers([], []);

    expect(result).toHaveLength(12);
    expect(new Set(result.map((entry) => entry.muscleGroup))).toEqual(
      new Set(MUSCLE_GROUPS)
    );
    for (const entry of result) {
      expect(entry.direct).toBe(0);
      expect(entry.indirect).toBe(0);
      expect(entry.currentTier).toBe(1);
      expect(entry.effectiveSets).toBe(0);
      expect(entry.threshold).toBe(2);
      expect(entry.fillFraction).toBe(0);
    }
  });

  it('advances to tier 4 with effectiveSets 6 and fillFraction 0.75 for 3 direct + 4 indirect sets (spec worked example)', () => {
    const exerciseDb = [
      exercise('direct-chest', ['chest'], []),
      exercise('indirect-chest', [], ['chest']),
    ];
    const exercises = [target('direct-chest', 3), target('indirect-chest', 4)];

    const result = computeMuscleGroupTiers(exercises, exerciseDb);
    const chest = tierFor(result, 'chest');

    // effective(3) = 3 + 4*0.75 = 6, clears tier 3's own threshold of 6,
    // so the group advances into tier 4, where effective(4) = 6 falls
    // short of tier 4's threshold of 8.
    expect(chest.direct).toBe(3);
    expect(chest.indirect).toBe(4);
    expect(chest.currentTier).toBe(4);
    expect(chest.effectiveSets).toBe(6);
    expect(chest.threshold).toBe(8);
    expect(chest.fillFraction).toBe(0.75);
  });

  it('advances to tier 3 with fillFraction ~0.9167 for 1 direct + 6 indirect sets, even though tier 3 is not cleared', () => {
    const exerciseDb = [
      exercise('direct-back', ['lats'], []),
      exercise('indirect-back', [], ['lats']),
    ];
    const exercises = [target('direct-back', 1), target('indirect-back', 6)];

    const result = computeMuscleGroupTiers(exercises, exerciseDb);
    const lats = tierFor(result, 'lats');

    // effective(2) = 1 + 6*1.0 = 7, clears tier 2's own threshold of 4,
    // so the group advances into tier 3, where effective(3) = 1 + 6*0.75
    // = 5.5 falls short of tier 3's threshold of 6 — it settles there
    // rather than advancing further.
    expect(lats.currentTier).toBe(3);
    expect(lats.effectiveSets).toBe(5.5);
    expect(lats.threshold).toBe(6);
    expect(lats.fillFraction).toBeCloseTo(0.9167, 4);
  });

  it('caps fillFraction at 1 for a group at tier 5 that also clears tier 5\'s own threshold', () => {
    const exerciseDb = [exercise('direct-quads', ['quads'], [])];
    const exercises = [target('direct-quads', 12)];

    const result = computeMuscleGroupTiers(exercises, exerciseDb);
    const quads = tierFor(result, 'quads');

    // effective(4) = 12 clears tier 4's threshold of 8, advancing to tier 5;
    // effective(5) = 12 also clears tier 5's own threshold of 12.
    expect(quads.currentTier).toBe(5);
    expect(quads.effectiveSets).toBe(12);
    expect(quads.threshold).toBe(12);
    expect(quads.fillFraction).toBe(1);
  });

  it('reports an uncapped partial fillFraction for a group that reaches tier 5 without clearing its own threshold', () => {
    const exerciseDb = [exercise('direct-hamstrings', ['hamstrings'], [])];
    const exercises = [target('direct-hamstrings', 8)];

    const result = computeMuscleGroupTiers(exercises, exerciseDb);
    const hamstrings = tierFor(result, 'hamstrings');

    // effective(4) = 8 clears tier 4's threshold of 8 exactly, advancing to
    // tier 5; effective(5) = 8 falls short of tier 5's threshold of 12, so
    // the group settles there uncapped rather than showing a maxed bar.
    expect(hamstrings.currentTier).toBe(5);
    expect(hamstrings.effectiveSets).toBe(8);
    expect(hamstrings.threshold).toBe(12);
    expect(hamstrings.fillFraction).toBeCloseTo(0.6667, 4);
  });

  it('ignores exercises entries whose exerciseId is not found in the exercise database', () => {
    const exerciseDb = [exercise('direct-chest', ['chest'], [])];
    const exercises = [target('direct-chest', 3), target('unknown-id', 10)];

    const result = computeMuscleGroupTiers(exercises, exerciseDb);
    const chest = tierFor(result, 'chest');

    // effective(1) = 3 clears tier 1's threshold of 2, advancing to tier 2,
    // where effective(2) = 3 falls short of tier 2's threshold of 4.
    expect(chest.direct).toBe(3);
    expect(chest.currentTier).toBe(2);
    expect(chest.effectiveSets).toBe(3);
  });
});

describe('computeTierProgress', () => {
  it('matches the tier reached by computeMuscleGroupTiers for the same direct/indirect pair (spec worked example)', () => {
    // Same 3 direct + 4 indirect worked example as computeMuscleGroupTiers's
    // "advances to tier 4" case above — computeTierProgress is the standalone
    // core that function delegates to per muscle group, so it must agree.
    const progress = computeTierProgress(3, 4);

    expect(progress.currentTier).toBe(4);
    expect(progress.effectiveSets).toBe(6);
    expect(progress.threshold).toBe(8);
    expect(progress.fillFraction).toBe(0.75);
  });

  it('returns tier 1 with 0 effective sets for a direct/indirect pair of 0/0', () => {
    const progress = computeTierProgress(0, 0);

    expect(progress.currentTier).toBe(1);
    expect(progress.effectiveSets).toBe(0);
    expect(progress.threshold).toBe(2);
    expect(progress.fillFraction).toBe(0);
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
