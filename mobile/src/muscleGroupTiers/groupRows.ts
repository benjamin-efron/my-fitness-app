import { computeMuscleGroupTiers, tierName } from './tiers';
import type { MuscleGroup, MuscleGroupTier, Tier, WeeklySets } from './tiers';
import type { Exercise } from '@/data/exercises';

/** One program exercise that gives a muscle group weekly sets. */
export type GroupSource = {
  exerciseId: string;
  name: string;
  weeklySets: number;
  /** True when the exercise works the group as a secondary muscle, so its sets count as indirect. */
  indirect: boolean;
};

export type GroupRow = MuscleGroupTier & {
  /** Direct sources first, then by weekly sets descending, then in program order. Empty when nothing works the group. */
  sources: GroupSource[];
};

function sourcesFor(
  muscleGroup: MuscleGroup,
  pool: WeeklySets[],
  exercisesById: Map<string, Exercise>
): GroupSource[] {
  const direct: GroupSource[] = [];
  const indirect: GroupSource[] = [];

  for (const target of pool) {
    const exercise = exercisesById.get(target.exerciseId);
    if (!exercise) {
      continue;
    }
    const source = { exerciseId: exercise.id, name: exercise.name, weeklySets: target.weeklySets };
    if (exercise.primaryMuscles.includes(muscleGroup)) {
      direct.push({ ...source, indirect: false });
    }
    if (exercise.secondaryMuscles.includes(muscleGroup)) {
      indirect.push({ ...source, indirect: true });
    }
  }

  // Array.prototype.sort is stable, so equal weekly sets keep program order.
  const mostSetsFirst = (a: GroupSource, b: GroupSource) => b.weeklySets - a.weeklySets;
  return [...direct.sort(mostSetsFirst), ...indirect.sort(mostSetsFirst)];
}

/**
 * Tier first, because effective sets at different tiers aren't comparable
 * (indirect sets count for less higher up). A group with no sets has no
 * tier and 0 effective sets, so the groups with nothing sort to the top.
 */
function missingAndLowFirst(a: GroupRow, b: GroupRow): number {
  if (a.currentTier !== b.currentTier) {
    return a.currentTier - b.currentTier;
  }
  if (a.effectiveSets !== b.effectiveSets) {
    return a.effectiveSets - b.effectiveSets;
  }
  return a.muscleGroup.localeCompare(b.muscleGroup);
}

/**
 * Every muscle group's numbers from `computeMuscleGroupTiers`, plus which
 * program exercises give it sets, ordered so the groups that are missing or
 * low come first.
 */
export function groupRows(pool: WeeklySets[], exerciseDb: Exercise[]): GroupRow[] {
  const exercisesById = new Map(exerciseDb.map((exercise) => [exercise.id, exercise]));

  return computeMuscleGroupTiers(pool, exerciseDb)
    .map((tier): GroupRow => ({
      ...tier,
      sources: sourcesFor(tier.muscleGroup, pool, exercisesById),
    }))
    .sort(missingAndLowFirst);
}

/**
 * Rounds to two decimals. Part sets come from discounted indirect sets and
 * from decimal weekly sets, whose sums can pick up floating-point tails.
 */
export function roundSets(value: number): number {
  return Math.round(value * 100) / 100;
}

/** "3.75 of 6 effective sets toward Baseline", or the total at tier 5, which has nothing after it. */
export function effectiveLine({ currentTier, effectiveSets, threshold }: MuscleGroupTier): string {
  if (currentTier === 5) {
    return `${roundSets(effectiveSets)} effective sets, at the top tier`;
  }
  return `${roundSets(effectiveSets)} of ${threshold} effective sets toward ${tierName((currentTier + 1) as Tier)}`;
}

/** "6 direct + 4 indirect sets", leaving out whichever there are none of, or "No sets yet". */
export function setsLine({ direct, indirect }: Pick<MuscleGroupTier, 'direct' | 'indirect'>): string {
  if (direct === 0 && indirect === 0) {
    return 'No sets yet';
  }
  const parts = [direct > 0 && `${roundSets(direct)} direct`, indirect > 0 && `${roundSets(indirect)} indirect`].filter(Boolean);
  const last = roundSets(indirect > 0 ? indirect : direct);
  return `${parts.join(' + ')} ${last === 1 ? 'set' : 'sets'}`;
}
