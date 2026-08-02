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
 * (not AsyncStorage), separate from `data/exercises.json` — see
 * specs/20260720-program-builder-weekly-plan/spec.md's "Warmup
 * exercises" data shape section.
 */
export function loadWarmupExercises(): WarmupExercise[] {
  return rawWarmupExercises as WarmupExercise[];
}
