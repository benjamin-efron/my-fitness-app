import rawWarmupExercises from '@data/warmupExercises.json';

export type WarmupExercise = {
  id: string;
  name: string;
  instructions: string;
};

/**
 * Returns the static warmup exercise menu, typed as `WarmupExercise[]`.
 *
 * `data/warmupExercises.json` is bundled read-only reference data
 * (not saved in the database), separate from `data/exercises.json` — see
 * openspec/specs/program-builder/spec.md's "Warmup exercise data".
 */
export function loadWarmupExercises(): WarmupExercise[] {
  return rawWarmupExercises as WarmupExercise[];
}
