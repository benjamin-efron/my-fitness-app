import { MUSCLE_GROUPS } from './tiers';
import type { MuscleGroup } from './tiers';
import type { Exercise } from '@/data/exercises';

export type CoverageRow = {
  muscleGroup: MuscleGroup;
  /** How many calibrated exercises have the group as a primary muscle. */
  direct: number;
  /** How many have it only as a secondary muscle. */
  indirect: number;
};

/**
 * How many of the calibrated exercises work each muscle group, in the order of
 * `MUSCLE_GROUPS`. Calibration has no weekly sets, so there are no tiers here.
 * An exercise that lists a group as both primary and secondary counts once, as
 * direct.
 */
export function coverageRows(calibrated: Exercise[]): CoverageRow[] {
  return MUSCLE_GROUPS.map((muscleGroup) => {
    const direct = calibrated.filter((exercise) => exercise.primaryMuscles.includes(muscleGroup)).length;
    const any = calibrated.filter(
      (exercise) => exercise.primaryMuscles.includes(muscleGroup) || exercise.secondaryMuscles.includes(muscleGroup)
    ).length;
    return { muscleGroup, direct, indirect: any - direct };
  });
}
