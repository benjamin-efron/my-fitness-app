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
 * the drill-in take. A program's weekly targets (`ProgramExerciseTarget`)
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
  /** Effective sets at the multiplier of the tier the bar measures against: the next tier, or tier 5 once reached. */
  effectiveSets: number;
  /** The entry threshold of the next tier, or tier 5's own once reached. */
  threshold: number;
  /** Progress to the next tier, 0-1. Always 1 at tier 5. */
  fillFraction: number;
};

/** Additional weekly sets a muscle group would gain if an in-progress, not-yet-confirmed Weekly Plan edit were saved — same units as `MuscleGroupTier.direct`/`.indirect` (`spec.md` section 3, "Proposal overlay"). */
export type ProposedDelta = {
  direct: number;
  indirect: number;
};

// eslint-disable-next-line @typescript-eslint/no-unused-vars -- used only to derive the Tier union type below, not at runtime
const TIERS = [0, 1, 2, 3, 4, 5] as const;

/** A tier reached, from 0 (no tier yet) to 5, the top. */
export type Tier = (typeof TIERS)[number];

type ReachableTier = Exclude<Tier, 0>;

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

/** "No tier yet" or "Tier 3", as the details and the big week show a tier. */
export function tierLabel(tier: Tier): string {
  return tier === 0 ? 'No tier yet' : `Tier ${tier}`;
}

/**
 * Works out one muscle group's tier and bar from its `direct`/`indirect`
 * set counts. Exposed standalone, not just inlined in
 * `computeMuscleGroupTiers` below, so the proposal overlay can score a
 * hypothetical pair (confirmed sets plus a `ProposedDelta`) through the
 * same tier math.
 *
 * Below tier 5 the bar measures progress to the next tier, at that tier's
 * multiplier and against its entry threshold, so entering a tier changes
 * the bar's color without emptying it. Tier 5 is always a full bar.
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
    fillFraction: currentTier === 5 ? 1 : Math.min(1, effectiveSets / threshold),
  };
}

function isMuscleGroup(value: string): value is MuscleGroup {
  return (MUSCLE_GROUPS as readonly string[]).includes(value);
}

/**
 * Per-group direct/indirect delta one exercise at a hypothetical
 * `weeklySets` would add — the live preview while a Weekly Plan target
 * is being entered/adjusted, before Confirm (`spec.md` section 2a
 * steps 2-3). Deliberately narrower than `computeMuscleGroupTiers`:
 * it's this one exercise's own primary/secondary contribution, not a
 * recomputation of the whole pool, so the caller can layer it onto an
 * already-computed `MuscleGroupTier` via `TierBar`'s `proposedDelta`
 * prop. A group absent from `exercise.primaryMuscles`/
 * `.secondaryMuscles` (or not one of the 12 tracked groups) has no key
 * in the result, matching `TierBar`'s "no proposedDelta -> no
 * extension" contract for every group this exercise doesn't touch.
 */
export function computeExerciseDelta(exercise: Exercise, weeklySets: number): Partial<Record<MuscleGroup, ProposedDelta>> {
  const deltas: Partial<Record<MuscleGroup, ProposedDelta>> = {};

  function addTo(group: string, direct: number, indirect: number) {
    if (!isMuscleGroup(group)) {
      return;
    }
    const existing = deltas[group] ?? { direct: 0, indirect: 0 };
    deltas[group] = { direct: existing.direct + direct, indirect: existing.indirect + indirect };
  }

  for (const group of exercise.primaryMuscles) {
    addTo(group, weeklySets, 0);
  }
  for (const group of exercise.secondaryMuscles) {
    addTo(group, 0, weeklySets);
  }

  return deltas;
}

/**
 * Implements `spec.md` section 3's "Tier calculation" for all 12
 * muscle groups at once — the shared core the summary and
 * filtered-detail tier views (and the proposal-overlay preview, via
 * `computeTierProgress` above) render from. `exercises` is the Weekly
 * Plan pool (`Program.exercises`), or any other list of weekly sets, such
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
