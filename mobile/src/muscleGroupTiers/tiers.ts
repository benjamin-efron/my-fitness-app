import type { Exercise } from '@/data/exercises';

/** The 12 muscle groups tracked for tier calculation, matching the values used in `data/exercises.json`. */
export const MUSCLE_GROUPS = [
  'chest',
  'upper_back',
  'lats',
  'shoulders',
  'glutes',
  'quads',
  'hamstrings',
  'biceps',
  'triceps',
  'core',
  'calves',
  'forearms',
] as const;

export type MuscleGroup = (typeof MUSCLE_GROUPS)[number];

/**
 * One exercise and how many sets of it a week holds: what the tier math and
 * Program's muscle groups take. A program's weekly targets (`ProgramExerciseTarget`)
 * fit this shape, and so do the sets logged in a week of workouts (see
 * `src/data/history.ts`).
 */
export type WeeklySets = {
  exerciseId: string;
  weeklySets: number;
};

export type MuscleGroupTier = {
  muscleGroup: MuscleGroup;
  direct: number;
  indirect: number;
  /** The tier the group has reached, or 0 before it reaches tier 1. */
  currentTier: Tier;
  /** Effective sets at the multiplier of the next tier, or of tier 5 once reached. */
  effectiveSets: number;
  /** The entry threshold of the next tier, or tier 5's own once reached. */
  threshold: number;
  /** How full the bar's step for each tier is, 0-1, from tier 1 to tier 5. */
  steps: number[];
};

/** A tier reached, from 0 (no tier yet) to 5, the top. */
export type Tier = 0 | 1 | 2 | 3 | 4 | 5;

type ReachableTier = Exclude<Tier, 0>;

export const REACHABLE_TIERS: readonly ReachableTier[] = [1, 2, 3, 4, 5];

// What each tier gives the user, from research/00-summary.md §6. The names
// are temporary, so nothing else should spell them out.
const TIER_MEANING: Record<Tier, { name: string; benefit: string }> = {
  0: { name: 'No tier yet', benefit: 'Too little to count on a benefit yet.' },
  1: { name: 'Health', benefit: 'Most of the long-term health benefit of strength training.' },
  2: { name: 'Maintain', benefit: 'Keeps the muscle and strength you have.' },
  3: {
    name: 'Baseline',
    benefit: 'Holds your fitness, with perhaps very slow growth. A good place for most groups, most weeks.',
  },
  4: { name: 'Build', benefit: 'A better chance of slow growth.' },
  5: { name: 'Grow', benefit: 'Reliable growth over 6 to 12 months or more.' },
};

// research/00-summary.md §6: indirect sets count in full at tiers 1-2,
// then get progressively discounted as the tier rises, so a muscle
// group with a lot of indirect volume but little direct volume can
// plateau below a threshold it would otherwise clear.
const INDIRECT_MULTIPLIER: Record<ReachableTier, number> = {
  1: 1.0,
  2: 1.0,
  3: 0.75,
  4: 0.75,
  5: 0.5,
};

// research/00-summary.md §6-7: the effective sets needed to enter each tier.
const TIER_THRESHOLD: Record<ReachableTier, number> = {
  1: 2,
  2: 4,
  3: 6,
  4: 8,
  5: 12,
};

function effectiveSetsAt(direct: number, indirect: number, tier: ReachableTier): number {
  return direct + indirect * INDIRECT_MULTIPLIER[tier];
}

/**
 * The tier a group has reached: starting with no tier, it enters each next
 * tier while its effective sets, at that tier's own multiplier, reach that
 * tier's entry threshold, and stops at the first tier it doesn't reach (or
 * at tier 5, the top).
 */
function currentTierFor(direct: number, indirect: number): Tier {
  let tier: Tier = 0;

  while (tier < 5) {
    const next = (tier + 1) as ReachableTier;
    if (effectiveSetsAt(direct, indirect, next) < TIER_THRESHOLD[next]) {
      break;
    }
    tier = next;
  }

  return tier;
}

/** How full a tier's step is: empty at the sets the tier before it takes, full at its own. Uses its own multiplier. */
function stepFor(direct: number, indirect: number, currentTier: Tier, tier: ReachableTier): number {
  if (tier <= currentTier) {
    return 1;
  }
  if (tier > currentTier + 1) {
    return 0;
  }
  const start = tier === 1 ? 0 : TIER_THRESHOLD[(tier - 1) as ReachableTier];
  // Indirect sets can count for less here than at the tier before, which would put it below empty.
  return Math.max(0, (effectiveSetsAt(direct, indirect, tier) - start) / (TIER_THRESHOLD[tier] - start));
}

/** "No tier yet" or "Baseline". */
export function tierName(tier: Tier): string {
  return TIER_MEANING[tier].name;
}

/** "No tier yet" or "Tier 3 · Baseline". */
export function tierLabel(tier: Tier): string {
  return tier === 0 ? tierName(tier) : `Tier ${tier} · ${tierName(tier)}`;
}

/** What being at a tier gives the user. */
export function tierBenefit(tier: Tier): string {
  return TIER_MEANING[tier].benefit;
}

/** The effective sets a tier takes. */
export function tierThreshold(tier: ReachableTier): number {
  return TIER_THRESHOLD[tier];
}

/**
 * Works out one muscle group's tier and bar from its `direct`/`indirect`
 * set counts.
 */
export function computeTierProgress(
  direct: number,
  indirect: number
): Omit<MuscleGroupTier, 'muscleGroup' | 'direct' | 'indirect'> {
  const currentTier = currentTierFor(direct, indirect);
  const measuredAgainst: ReachableTier = currentTier === 5 ? 5 : ((currentTier + 1) as ReachableTier);
  const threshold = TIER_THRESHOLD[measuredAgainst];
  const effectiveSets = effectiveSetsAt(direct, indirect, measuredAgainst);

  return {
    currentTier,
    effectiveSets,
    threshold,
    steps: REACHABLE_TIERS.map((tier) => stepFor(direct, indirect, currentTier, tier)),
  };
}

/**
 * Works out all 12 muscle groups' tiers at once, for every screen that shows
 * them. `exercises` is the program's
 * weekly targets (`Program.exercises`), or any other list of weekly sets, such
 * as a week of logged workouts; entries whose `exerciseId` isn't found in
 * `exerciseDb` are excluded from every group's sums.
 */
export function computeMuscleGroupTiers(exercises: WeeklySets[], exerciseDb: Exercise[]): MuscleGroupTier[] {
  const exercisesById = new Map(exerciseDb.map((exercise) => [exercise.id, exercise]));

  return MUSCLE_GROUPS.map((muscleGroup) => {
    let direct = 0;
    let indirect = 0;

    for (const target of exercises) {
      const exercise = exercisesById.get(target.exerciseId);
      if (!exercise) {
        continue;
      }
      if (exercise.primaryMuscles.includes(muscleGroup)) {
        direct += target.weeklySets;
      }
      if (exercise.secondaryMuscles.includes(muscleGroup)) {
        indirect += target.weeklySets;
      }
    }

    return { muscleGroup, direct, indirect, ...computeTierProgress(direct, indirect) };
  });
}
