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
  currentTier: Tier;
  effectiveSets: number;
  threshold: number;
  fillFraction: number;
};

/** Additional weekly sets a muscle group would gain if an in-progress, not-yet-confirmed Weekly Plan edit were saved — same units as `MuscleGroupTier.direct`/`.indirect` (`spec.md` section 3, "Proposal overlay"). */
export type ProposedDelta = {
  direct: number;
  indirect: number;
};

// eslint-disable-next-line @typescript-eslint/no-unused-vars -- used only to derive the Tier union type below, not at runtime
const TIERS = [1, 2, 3, 4, 5] as const;

type Tier = (typeof TIERS)[number];

// research/00-summary.md §6: indirect sets count in full at tiers 1-2,
// then get progressively discounted as the tier rises, so a muscle
// group with a lot of indirect volume but little direct volume can
// plateau below a threshold it would otherwise clear.
const INDIRECT_MULTIPLIER: Record<Tier, number> = {
  1: 1.0,
  2: 1.0,
  3: 0.75,
  4: 0.75,
  5: 0.5,
};

const TIER_THRESHOLD: Record<Tier, number> = {
  1: 2,
  2: 4,
  3: 6,
  4: 8,
  5: 12,
};

function effectiveSetsAt(direct: number, indirect: number, tier: Tier): number {
  return direct + indirect * INDIRECT_MULTIPLIER[tier];
}

/**
 * The tier reached by sequential advancement, per `spec.md` section 3's
 * "Tier calculation" — starts at tier 1 and keeps advancing one tier at
 * a time for as long as each tier's own effective-sets figure clears
 * that same tier's own threshold, settling in the first tier whose own
 * threshold it doesn't clear (or tier 5, the ceiling).
 */
function currentTierFor(direct: number, indirect: number): Tier {
  let tier: Tier = 1;

  while (tier < 5 && effectiveSetsAt(direct, indirect, tier) >= TIER_THRESHOLD[tier]) {
    tier = (tier + 1) as Tier;
  }

  return tier;
}

/**
 * Runs `spec.md` section 3's "Tier calculation" (sequential advancement)
 * for one muscle group's `direct`/`indirect` set counts. Exposed
 * standalone — not just inlined in `computeMuscleGroupTiers` below — so
 * the proposal overlay (`spec.md` section 3, "Proposal overlay") can
 * score a hypothetical `direct`/`indirect` pair (confirmed sets plus a
 * `ProposedDelta`) through the exact same tier math, rather than a
 * second calculation mode of its own.
 */
export function computeTierProgress(
  direct: number,
  indirect: number
): Omit<MuscleGroupTier, 'muscleGroup' | 'direct' | 'indirect'> {
  const currentTier = currentTierFor(direct, indirect);
  const threshold = TIER_THRESHOLD[currentTier];
  const effectiveSets = effectiveSetsAt(direct, indirect, currentTier);

  return {
    currentTier,
    effectiveSets,
    threshold,
    fillFraction: Math.min(1, effectiveSets / threshold),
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
