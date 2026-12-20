import { useCallback, useState } from 'react';
import { useFocusEffect } from 'expo-router';

import { getCalibrations } from '@/data/calibrationStorage';
import type { CalibrationResult } from '@/data/calibrationStorage';
import { getGym } from '@/data/gymStorage';
import { availableEquipment } from '@/data/gym';
import type { Exercise } from '@/data/exercises';

/**
 * Every calibration by exercise id, and what the saved gym can use. Both are
 * read each time the screen comes into view, since a screen stays open under
 * the ones it leads to. `calibrations` is `null` until they've been read, and
 * `gymEquipment` is `null` with no gym saved.
 */
export function useCalibrations(exercises: Exercise[]) {
  const [loaded, setLoaded] = useState<{
    calibrations: ReadonlyMap<string, CalibrationResult> | null;
    gymEquipment: ReadonlySet<string> | null;
  }>({ calibrations: null, gymEquipment: null });

  useFocusEffect(
    useCallback(() => {
      let cancelled = false;

      async function load() {
        const [calibrations, gym] = await Promise.all([
          getCalibrations(exercises.map((exercise) => exercise.id)),
          getGym(),
        ]);
        if (!cancelled) {
          setLoaded({ calibrations, gymEquipment: gym ? availableEquipment(gym) : null });
        }
      }

      load();

      return () => {
        cancelled = true;
      };
    }, [exercises])
  );

  return loaded;
}
