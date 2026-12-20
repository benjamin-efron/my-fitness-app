import type { Exercise } from '@/data/exercises';

/** What a list of exercises is narrowed to. Nothing chosen narrows nothing. */
export type ExerciseFilters = {
  /** An exercise has to work every one of these, directly or indirectly. */
  muscleGroups: ReadonlySet<string>;
  /** An exercise has to use at least one of these. */
  equipment: ReadonlySet<string>;
};

export const NO_FILTERS: ExerciseFilters = { muscleGroups: new Set(), equipment: new Set() };

export function worksDirectly(exercise: Exercise, muscleGroup: string): boolean {
  return exercise.primaryMuscles.includes(muscleGroup);
}

/** Whether an exercise works a muscle group at all, directly or indirectly. */
export function works(exercise: Exercise, muscleGroup: string): boolean {
  return worksDirectly(exercise, muscleGroup) || exercise.secondaryMuscles.includes(muscleGroup);
}

/** The exercises with `query` anywhere in their name, ignoring capital letters and spaces around it. */
export function searchByName(exercises: Exercise[], query: string): Exercise[] {
  const wanted = query.trim().toLowerCase();
  return exercises.filter((exercise) => exercise.name.toLowerCase().includes(wanted));
}

/** The exercises that pass every filter, in the order given. */
export function applyFilters(exercises: Exercise[], { muscleGroups, equipment }: ExerciseFilters): Exercise[] {
  return exercises.filter(
    (exercise) =>
      [...muscleGroups].every((muscleGroup) => works(exercise, muscleGroup)) &&
      (equipment.size === 0 || exercise.equipment.some((type) => equipment.has(type)))
  );
}
