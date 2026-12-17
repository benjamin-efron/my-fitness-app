import { useEffect, useMemo, useState } from 'react';
import { StyleSheet, Switch, Text, View } from 'react-native';

import { ExerciseFilterControls } from '@/components/ExerciseFilterControls';
import { ExerciseList } from '@/components/ExerciseList';
import { colors, typography } from '@/constants/theme';
import { isCalibrated } from '@/data/calibrationStorage';
import { EMPTY_FILTERS, applyExerciseFilters } from '@/data/exerciseFilters';
import type { ExerciseFilters } from '@/data/exerciseFilters';
import { loadExercises } from '@/data/exercises';
import type { Exercise } from '@/data/exercises';
import { availableEquipment } from '@/data/gym';
import { getGym } from '@/data/gymStorage';
import type { MuscleGroup } from '@/muscleGroupTiers';

type Props = {
  /** Exercises already in the program, marked "In program" on their cards. */
  inProgramIds?: ReadonlySet<string>;
  /** The muscle group the list starts narrowed to. */
  muscleGroup?: MuscleGroup;
  onSelect: (exercise: Exercise) => void;
};

/**
 * The list to pick a program exercise from: the same cards, search and
 * filters (`ExerciseFilterControls`) as `/calibrate`, in database order,
 * plus its own "Calibrated only" toggle, off to begin with. With a gym
 * saved, "My gym only" narrows it to what the gym can do, starting on.
 * Every listed exercise can be picked, whatever the toggles say.
 */
export function ExercisePicker({ inProgramIds, muscleGroup, onSelect }: Props) {
  const [exercises] = useState<Exercise[]>(() => loadExercises());
  const [calibratedIds, setCalibratedIds] = useState<ReadonlySet<string>>(new Set());
  const [calibratedOnly, setCalibratedOnly] = useState(false);
  const [filters, setFilters] = useState<ExerciseFilters>(() =>
    muscleGroup ? { ...EMPTY_FILTERS, muscleGroups: new Set([muscleGroup]) } : EMPTY_FILTERS
  );
  const [gymEquipment, setGymEquipment] = useState<ReadonlySet<string> | null | undefined>(undefined);

  useEffect(() => {
    let cancelled = false;

    // The gym is read with calibration status and both are set together.
    // Until then `gymEquipment` is `undefined` and the list is empty, so it
    // never shows every exercise for a moment and then narrows.
    async function loadCalibrationStatusAndGym() {
      const [entries, gym] = await Promise.all([
        Promise.all(exercises.map(async (exercise) => [exercise.id, await isCalibrated(exercise.id)] as const)),
        getGym(),
      ]);

      if (!cancelled) {
        setCalibratedIds(new Set(entries.filter(([, calibrated]) => calibrated).map(([id]) => id)));
        setGymEquipment(gym ? availableEquipment(gym) : null);
      }
    }

    loadCalibrationStatusAndGym();

    return () => {
      cancelled = true;
    };
  }, [exercises]);

  const visibleExercises = useMemo(
    () =>
      (gymEquipment === undefined ? ([] as Exercise[]) : applyExerciseFilters(exercises, filters, gymEquipment)).filter(
        (exercise) => !calibratedOnly || calibratedIds.has(exercise.id)
      ),
    [exercises, filters, gymEquipment, calibratedOnly, calibratedIds]
  );

  return (
    <View style={styles.container}>
      <ExerciseFilterControls
        exercises={exercises}
        filters={filters}
        onChange={setFilters}
        hasGym={gymEquipment != null}
      >
        <View style={styles.toggleRow}>
          <Text style={styles.toggleLabel}>Calibrated only</Text>
          <Switch accessibilityLabel="Calibrated only" value={calibratedOnly} onValueChange={setCalibratedOnly} />
        </View>
      </ExerciseFilterControls>
      <ExerciseList
        exercises={visibleExercises}
        calibratedIds={calibratedIds}
        inProgramIds={inProgramIds}
        onExercisePress={onSelect}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
    gap: 12,
  },
  toggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  toggleLabel: {
    ...typography.label,
    color: colors.text,
  },
});
