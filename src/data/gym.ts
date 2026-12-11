/**
 * The equipment the user has, as saved on the My Gym screen (see
 * `openspec/specs/my-gym/spec.md`). Pure helpers only, so the shared
 * exercise filters can use them without importing storage; saving and
 * reading live in `gymStorage.ts`.
 */
export type Gym = {
  /** Raw equipment ids that need gear, e.g. `dumbbell`. Never holds what needs no gear. */
  equipment: string[];
  /** ISO 8601, set on every save. */
  updatedAt: string;
};

/** Equipment values that need nothing, so every gym has them and they're never ticked or saved. */
export const ALWAYS_AVAILABLE_EQUIPMENT: readonly string[] = ['bodyweight', 'none'];

export function needsNoGear(equipment: string): boolean {
  return ALWAYS_AVAILABLE_EQUIPMENT.includes(equipment);
}

/** Everything an exercise may use at this gym: its own equipment plus what needs no gear. */
export function availableEquipment(gym: Gym): ReadonlySet<string> {
  return new Set([...ALWAYS_AVAILABLE_EQUIPMENT, ...gym.equipment]);
}
