import { useEffect, useState } from 'react';

import { NO_FILTERS } from './filters';
import type { ExerciseFilters } from './filters';
import { availableEquipment } from '@/data/gym';
import { getGym } from '@/data/gymStorage';

/**
 * Keeps the chosen equipment between screens that each have their own filters.
 * `null` means nothing has been chosen yet, so the next screen starts with the
 * gym's.
 */
export type EquipmentMemory = {
  recall: () => ReadonlySet<string> | null;
  remember: (equipment: ReadonlySet<string>) => void;
  forget: () => void;
};

export function createEquipmentMemory(): EquipmentMemory {
  let chosen: ReadonlySet<string> | null = null;
  return {
    recall: () => chosen,
    remember: (equipment) => {
      chosen = equipment;
    },
    forget: () => {
      chosen = null;
    },
  };
}

/**
 * The filters for one list of exercises, starting with the equipment in
 * `memory`, or else everything the saved gym can use. `filters` is `null`
 * until the gym has been read, so a list never shows every exercise for a
 * moment and then narrows.
 */
export function useExerciseFilters(memory: EquipmentMemory) {
  const [filters, setFilters] = useState<ExerciseFilters | null>(null);
  /** What the gym can use, including what needs no equipment. `null` with no gym saved. */
  const [gymEquipment, setGymEquipment] = useState<ReadonlySet<string> | null>(null);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      const gym = await getGym();
      if (!cancelled) {
        const available = gym ? availableEquipment(gym) : null;
        setGymEquipment(available);
        setFilters({ ...NO_FILTERS, equipment: memory.recall() ?? available ?? NO_FILTERS.equipment });
      }
    }

    load();

    return () => {
      cancelled = true;
    };
  }, [memory]);

  function changeFilters(next: ExerciseFilters) {
    memory.remember(next.equipment);
    setFilters(next);
  }

  return { filters, gymEquipment, changeFilters };
}
