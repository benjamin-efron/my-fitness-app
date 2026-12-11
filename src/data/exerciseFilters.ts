import type { Exercise } from './exercises';

/**
 * The search and filter state shared by the `/calibrate` list and the
 * Program Builder exercise picker. It lives in screen state only and is
 * never saved.
 */
export type ExerciseFilters = {
  searchQuery: string;
  muscleGroups: ReadonlySet<string>;
  /** Only used when exactly one muscle group is selected; see `applyExerciseFilters`. */
  primaryTierFirst: boolean;
  equipment: ReadonlySet<string>;
  /**
   * "My gym only": narrow to what the saved gym can do. On by default, and
   * does nothing when the screen has no gym; see `applyExerciseFilters`.
   */
  gymOnly: boolean;
};

export const EMPTY_FILTERS: ExerciseFilters = {
  searchQuery: '',
  muscleGroups: new Set(),
  primaryTierFirst: true,
  equipment: new Set(),
  gymOnly: true,
};

function totalMuscleCount(exercise: Exercise): number {
  return exercise.primaryMuscles.length + exercise.secondaryMuscles.length;
}

/**
 * Total muscle groups worked (primary + secondary), most first: the
 * "highest-value exercise" order the `/calibrate` list starts in.
 * `Array.prototype.sort` is stable, so equal totals keep their
 * database order.
 */
export function sortByMuscleCountDesc(exercises: Exercise[]): Exercise[] {
  return [...exercises].sort((a, b) => totalMuscleCount(b) - totalMuscleCount(a));
}

/**
 * Matches if *any* selected group is one of the exercise's primary or
 * secondary muscles. There's no "match all" mode, and primary versus
 * secondary only matters for the target sort below.
 */
function matchesMuscleGroups(exercise: Exercise, selectedGroups: ReadonlySet<string>): boolean {
  if (selectedGroups.size === 0) {
    return true;
  }
  return (
    exercise.primaryMuscles.some((muscle) => selectedGroups.has(muscle)) ||
    exercise.secondaryMuscles.some((muscle) => selectedGroups.has(muscle))
  );
}

/** Matches if the exercise's equipment includes *any* selected type. */
function matchesEquipment(exercise: Exercise, selectedEquipment: ReadonlySet<string>): boolean {
  if (selectedEquipment.size === 0) {
    return true;
  }
  return exercise.equipment.some((type) => selectedEquipment.has(type));
}

/**
 * Matches if the gym has *every* piece of the exercise's equipment. Each
 * exercise lists one piece today, but needing all of them stays right if
 * that changes.
 */
function matchesGym(exercise: Exercise, gymEquipment: ReadonlySet<string> | null, gymOnly: boolean): boolean {
  if (!gymOnly || gymEquipment === null) {
    return true;
  }
  return exercise.equipment.every((type) => gymEquipment.has(type));
}

/**
 * With exactly one muscle group selected, exercises where it's a primary
 * muscle come before those where it's only secondary (or the reverse).
 * Each half keeps the order it came in, so a caller's own starting order
 * (count-desc on `/calibrate`, database order in the picker) still holds
 * within each half.
 */
function partitionByTargetMuscle(exercises: Exercise[], target: string, primaryTierFirst: boolean): Exercise[] {
  const primary = exercises.filter((exercise) => exercise.primaryMuscles.includes(target));
  const secondary = exercises.filter((exercise) => !exercise.primaryMuscles.includes(target));
  return primaryTierFirst ? [...primary, ...secondary] : [...secondary, ...primary];
}

/**
 * Narrows `exercises` to those passing every active filter (name search,
 * muscle groups, equipment and, given the saved gym's available equipment
 * from `availableEquipment`, "My gym only"), keeping their order, then
 * applies the target-muscle split when exactly one muscle group is
 * selected. With no gym (`null`, the default) nothing is narrowed by gym.
 * Screen-specific toggles such as "Hide calibrated" are applied by the
 * screen itself.
 */
export function applyExerciseFilters(
  exercises: Exercise[],
  filters: ExerciseFilters,
  gymEquipment: ReadonlySet<string> | null = null
): Exercise[] {
  const query = filters.searchQuery.trim().toLowerCase();

  const filtered = exercises.filter(
    (exercise) =>
      (!query || exercise.name.toLowerCase().includes(query)) &&
      matchesMuscleGroups(exercise, filters.muscleGroups) &&
      matchesEquipment(exercise, filters.equipment) &&
      matchesGym(exercise, gymEquipment, filters.gymOnly)
  );

  if (filters.muscleGroups.size === 1) {
    const [target] = filters.muscleGroups;
    return partitionByTargetMuscle(filtered, target, filters.primaryTierFirst);
  }

  return filtered;
}

/** Returns a copy of `set` with `value` added if it was missing, or removed if it was there. */
export function toggleInSet(set: ReadonlySet<string>, value: string): ReadonlySet<string> {
  const next = new Set(set);
  if (next.has(value)) {
    next.delete(value);
  } else {
    next.add(value);
  }
  return next;
}
