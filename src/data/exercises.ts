import rawExercises from '@data/exercises.json';

export type Exercise = {
  id: string;
  name: string;
  primaryMuscles: string[];
  secondaryMuscles: string[];
  equipment: string[];
};

/**
 * Returns the static exercise database, typed as `Exercise[]`.
 *
 * `data/exercises.json` is bundled read-only reference data (not saved
 * in the database) — see openspec/specs/exercise-calibration/spec.md.
 */
export function loadExercises(): Exercise[] {
  return rawExercises as Exercise[];
}
