import { createEquipmentMemory } from '@/exerciseFilters';

/**
 * The equipment chosen while Calibration is open, so it's the same from one
 * muscle group to the next. Opening Calibration forgets it.
 */
export const calibrationEquipment = createEquipmentMemory();
