import { computeMuscleGroupTiers } from './tiers';
import type { MuscleGroup, MuscleGroupTier } from './tiers';
import type { Exercise } from '@/data/exercises';
import type { ProgramExerciseTarget } from '@/data/programStorage';

/** One program exercise that gives a muscle group weekly sets. */
export type DrillInSource = {
  exerciseId: string;
  name: string;
  weeklySets: number;
  /** True when the exercise works the group as a secondary muscle, so its sets count as indirect. */
  indirect: boolean;
};

export type DrillInRow = MuscleGroupTier & {
  /** Effective sets still needed to reach the next tier, or `null` at tier 5, the top tier. */
  setsToNextTier: number | null;
  /** Direct sources first, then by weekly sets descending, then in program order. Empty when nothing works the group. */
  sources: DrillInSource[];
};

function sourcesFor(
  muscleGroup: MuscleGroup,
  pool: ProgramExerciseTarget[],
  exercisesById: Map<string, Exercise>
): DrillInSource[] {
  const direct: DrillInSource[] = [];
  const indirect: DrillInSource[] = [];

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
  const mostSetsFirst = (a: DrillInSource, b: DrillInSource) => b.weeklySets - a.weeklySets;
  return [...direct.sort(mostSetsFirst), ...indirect.sort(mostSetsFirst)];
}

/**
 * Tier first, because effective sets at different tiers aren't comparable
 * (indirect sets count for less higher up). A group with no sets is always
 * tier 1 at 0 effective sets, so the groups with nothing sort to the top.
 */
function missingAndLowFirst(a: DrillInRow, b: DrillInRow): number {
  if (a.currentTier !== b.currentTier) {
    return a.currentTier - b.currentTier;
  }
  if (a.effectiveSets !== b.effectiveSets) {
    return a.effectiveSets - b.effectiveSets;
  }
  return a.muscleGroup.localeCompare(b.muscleGroup);
}

/**
 * The drill-in's rows: every muscle group's numbers from
 * `computeMuscleGroupTiers`, plus what the next tier needs and which
 * program exercises give it sets, ordered so the groups that are missing or
 * low come first. Same inputs as `computeMuscleGroupTiers`, so the drill-in
 * can never disagree with the bars drawn from the same pool.
 */
export function drillInRows(pool: ProgramExerciseTarget[], exerciseDb: Exercise[]): DrillInRow[] {
  const exercisesById = new Map(exerciseDb.map((exercise) => [exercise.id, exercise]));

  return computeMuscleGroupTiers(pool, exerciseDb)
    .map((tier): DrillInRow => ({
      ...tier,
      setsToNextTier: tier.currentTier === 5 ? null : tier.threshold - tier.effectiveSets,
      sources: sourcesFor(tier.muscleGroup, pool, exercisesById),
    }))
    .sort(missingAndLowFirst);
}
