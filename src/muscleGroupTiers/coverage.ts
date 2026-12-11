import { MUSCLE_GROUPS } from './tiers';
import type { MuscleGroup } from './tiers';
import type { Exercise } from '@/data/exercises';

/** A calibrated exercise that works a muscle group. */
export type CoverageExercise = {
  exerciseId: string;
  name: string;
};

export type CoverageRow = {
  muscleGroup: MuscleGroup;
  /** True when at least one calibrated exercise works the group directly. */
  covered: boolean;
  /** Calibrated exercises with the group as a primary muscle, alphabetically by name. */
  direct: CoverageExercise[];
  /** Calibrated exercises with the group only as a secondary muscle, alphabetically by name. */
  indirect: CoverageExercise[];
};

function byName(a: CoverageExercise, b: CoverageExercise): number {
  return a.name.localeCompare(b.name) || a.exerciseId.localeCompare(b.exerciseId);
}

/** 0 for a group with nothing, 1 for a group worked only indirectly, 2 for a covered group. */
function coverageRank(row: CoverageRow): number {
  if (row.direct.length > 0) {
    return 2;
  }
  return row.indirect.length > 0 ? 1 : 0;
}

/**
 * Missing first: groups with no calibrated exercise, then groups worked
 * only indirectly, then covered groups by fewest direct exercises. Ties
 * go alphabetically by muscle group identifier, as in the drill-in.
 */
function missingFirst(a: CoverageRow, b: CoverageRow): number {
  const rank = coverageRank(a) - coverageRank(b);
  if (rank !== 0) {
    return rank;
  }
  if (a.direct.length !== b.direct.length) {
    return a.direct.length - b.direct.length;
  }
  return a.muscleGroup.localeCompare(b.muscleGroup);
}

/**
 * What the calibrated exercises cover: one row per muscle group in
 * `MUSCLE_GROUPS`, with the calibrated exercises that work it directly
 * (as a primary muscle) and indirectly (as a secondary muscle only),
 * ordered so the groups that are missing come first.
 *
 * Calibration has no weekly sets, so there are no tiers here, only
 * whether a group has an exercise. A group counts as covered only when
 * one works it directly, since an exercise that only works a group
 * secondarily won't build it on its own. An exercise that lists a group
 * as both primary and secondary is listed once, as direct. Calibrated
 * ids that aren't in `exerciseDb` are ignored.
 */
export function coverageRows(calibratedIds: ReadonlySet<string>, exerciseDb: Exercise[]): CoverageRow[] {
  const calibrated = exerciseDb.filter((exercise) => calibratedIds.has(exercise.id));

  return MUSCLE_GROUPS.map((muscleGroup): CoverageRow => {
    const direct: CoverageExercise[] = [];
    const indirect: CoverageExercise[] = [];

    for (const exercise of calibrated) {
      const entry = { exerciseId: exercise.id, name: exercise.name };
      if (exercise.primaryMuscles.includes(muscleGroup)) {
        direct.push(entry);
      } else if (exercise.secondaryMuscles.includes(muscleGroup)) {
        indirect.push(entry);
      }
    }

    return {
      muscleGroup,
      covered: direct.length > 0,
      direct: direct.sort(byName),
      indirect: indirect.sort(byName),
    };
  }).sort(missingFirst);
}
