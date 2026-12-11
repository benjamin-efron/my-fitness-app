import { useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, Switch, Text, View } from 'react-native';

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

type Props = {
  /** Exercises already in the program, marked "In program" on their cards. */
  inProgramIds?: ReadonlySet<string>;
  onSelect: (exercise: Exercise) => void;
  onCancel: () => void;
};

/**
 * The Program Builder exercise picker: the same cards as `/calibrate`,
 * in database order, with the same search and filters
 * (`ExerciseFilterControls`) plus its own "Calibrated only" toggle (off
 * by default, so the full database is browsable). With a gym saved, "My
 * gym only" narrows it to what the gym can do, on each time the picker
 * opens. Every listed exercise stays selectable whatever the toggles
 * say. Exercises already in the
 * program carry an "In program" badge; what selecting one does is up to
 * the editor (it opens that entry's edit form rather than adding it
 * twice). Cancel returns to the editor without choosing anything.
 *
 * A plain component rather than its own route — it mounts fresh
 * wherever it's presented (unlike `/calibrate`, which stays mounted
 * under a persistent Stack and so needs `useFocusEffect` to refresh on
 * return), so a mount-time effect is enough to resolve calibration
 * status and read the gym, and its filters start cleared each time it opens.
 */
export function ExercisePicker({ inProgramIds, onSelect, onCancel }: Props) {
  const [exercises] = useState<Exercise[]>(() => loadExercises());
  const [calibratedIds, setCalibratedIds] = useState<ReadonlySet<string>>(new Set());
  const [calibratedOnly, setCalibratedOnly] = useState(false);
  const [filters, setFilters] = useState<ExerciseFilters>(EMPTY_FILTERS);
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
      <View style={styles.header}>
        <Text style={styles.title}>Pick an exercise</Text>
        <Pressable onPress={onCancel} accessibilityRole="button" accessibilityLabel="Cancel" hitSlop={8}>
          <Text style={styles.cancelText}>Cancel</Text>
        </Pressable>
      </View>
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
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  title: {
    ...typography.cardTitle,
    color: colors.text,
  },
  cancelText: {
    ...typography.label,
    color: colors.text,
    fontWeight: '600',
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
