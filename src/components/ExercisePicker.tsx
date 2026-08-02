import { useEffect, useState } from 'react';
import { StyleSheet, Switch, Text, View } from 'react-native';

import { ExerciseList } from '@/components/ExerciseList';
import { colors, typography } from '@/constants/theme';
import { isCalibrated } from '@/data/calibrationStorage';
import { loadExercises } from '@/data/exercises';
import type { Exercise } from '@/data/exercises';

type Props = {
  onSelect: (exercise: Exercise) => void;
};

/**
 * The exercise picker from `spec.md` section 2a step 1: reuses
 * `/calibrate`'s `ExerciseList`/`ExerciseCard` as-is, adding one
 * addition — a "calibrated only" toggle (off by default, so the full
 * database is browsable) that narrows the rendered list to exercises
 * with a saved `CalibrationResult`. Any rendered exercise stays
 * selectable regardless of the toggle's state; the toggle only affects
 * which rows render, not whether a rendered row can be picked.
 *
 * A plain component rather than its own route — it mounts fresh
 * wherever it's presented (unlike `/calibrate`, which stays mounted
 * under a persistent Stack and so needs `useFocusEffect` to refresh on
 * return), so a mount-time effect is enough to resolve calibration
 * status.
 */
export function ExercisePicker({ onSelect }: Props) {
  const [exercises] = useState<Exercise[]>(() => loadExercises());
  const [calibratedIds, setCalibratedIds] = useState<ReadonlySet<string>>(new Set());
  const [calibratedOnly, setCalibratedOnly] = useState(false);

  useEffect(() => {
    let cancelled = false;

    async function loadCalibrationStatus() {
      const entries = await Promise.all(
        exercises.map(async (exercise) => [exercise.id, await isCalibrated(exercise.id)] as const)
      );

      if (!cancelled) {
        setCalibratedIds(new Set(entries.filter(([, calibrated]) => calibrated).map(([id]) => id)));
      }
    }

    loadCalibrationStatus();

    return () => {
      cancelled = true;
    };
  }, [exercises]);

  const visibleExercises = calibratedOnly
    ? exercises.filter((exercise) => calibratedIds.has(exercise.id))
    : exercises;

  return (
    <View style={styles.container}>
      <View style={styles.toggleRow}>
        <Text style={styles.toggleLabel}>Calibrated only</Text>
        <Switch accessibilityLabel="Calibrated only" value={calibratedOnly} onValueChange={setCalibratedOnly} />
      </View>
      <ExerciseList exercises={visibleExercises} calibratedIds={calibratedIds} onExercisePress={onSelect} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  toggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: 16,
  },
  toggleLabel: {
    ...typography.label,
    color: colors.text,
  },
});
