import { displayName } from './displayNames';
import type { Exercise } from './exercises';
import { needsNoGear } from './gym';
import { MUSCLE_GROUPS } from '@/muscleGroupTiers';

/**
 * Every distinct muscle group appearing across all entries'
 * `primaryMuscles` and `secondaryMuscles`, deduplicated, so the filter
 * comes straight from the loaded data instead of a hand-maintained list.
 * Ordered like `MUSCLE_GROUPS`, the order the Program overview's Set
 * counts chips use, so the same names sit in the same places across the
 * app. A group the data has that isn't in that list goes last, in the
 * order it was found, so new data still shows up.
 */
export function getMuscleGroupOptions(exercises: Exercise[]): string[] {
  const options = new Set<string>();

  for (const exercise of exercises) {
    for (const muscle of exercise.primaryMuscles) {
      options.add(muscle);
    }
    for (const muscle of exercise.secondaryMuscles) {
      options.add(muscle);
    }
  }

  const known: readonly string[] = MUSCLE_GROUPS;
  const rank = (muscle: string) => (known.includes(muscle) ? known.indexOf(muscle) : known.length);
  // `sort` is stable, so unknown groups keep the order they were found in.
  return Array.from(options).sort((a, b) => rank(a) - rank(b));
}

/**
 * Every distinct equipment value appearing across all entries'
 * `equipment`, deduplicated, ordered alphabetically by the name the
 * user reads (`displayName`), since every option is shown at once and
 * there's no other natural order for equipment.
 */
export function getEquipmentOptions(exercises: Exercise[]): string[] {
  const options = new Set<string>();

  for (const exercise of exercises) {
    for (const equipment of exercise.equipment) {
      options.add(equipment);
    }
  }

  return Array.from(options).sort((a, b) => displayName(a).localeCompare(displayName(b), 'en'));
}

/**
 * The equipment the My Gym screen offers to tick: every equipment option
 * except what needs no gear, which every gym has. Same order as the
 * Equipment filter.
 */
export function getGymEquipmentOptions(exercises: Exercise[]): string[] {
  return getEquipmentOptions(exercises).filter((equipment) => !needsNoGear(equipment));
}
