import { useCallback, useMemo, useState } from 'react';
import { router, useFocusEffect } from 'expo-router';
import { StyleSheet, Switch, Text, View } from 'react-native';

import { ExerciseFilterControls } from '@/components/ExerciseFilterControls';
import { ExerciseList } from '@/components/ExerciseList';
import { colors, typography } from '@/constants/theme';
import { isCalibrated } from '@/data/calibrationStorage';
import { EMPTY_FILTERS, applyExerciseFilters, sortByMuscleCountDesc } from '@/data/exerciseFilters';
import type { ExerciseFilters } from '@/data/exerciseFilters';
import { loadExercises } from '@/data/exercises';
import type { Exercise } from '@/data/exercises';
import { CalibrationCoverage } from '@/muscleGroupTiers';
import type { MuscleGroup } from '@/muscleGroupTiers';

/**
 * `/calibrate` — the exercise list from spec.md's "1. Exercise list".
 * Owns "what to render": loading the exercise data, the default
 * sort, resolving calibration status, and narrowing/re-sorting the
 * list via the shared search and filters (`ExerciseFilterControls`,
 * also used by the Program Builder picker) plus this screen's own
 * hide-calibrated toggle. Above the controls, `CalibrationCoverage`
 * summarizes which muscle groups the calibrated exercises cover, and a
 * group picked in its sheet becomes the list's only muscle group filter.
 * Rendering itself ("how to render it") is `ExerciseList`, which only
 * ever sees the already-filtered/sorted list — it stays unaware that
 * filtering exists. The equipment filter is transient/derived only —
 * per spec.md's non-goals, there's no persisted record of what
 * equipment the user actually owns.
 */
export default function CalibrateList() {
  const [exercises] = useState<Exercise[]>(() => sortByMuscleCountDesc(loadExercises()));
  const [calibratedIds, setCalibratedIds] = useState<ReadonlySet<string>>(new Set());
  const [hideCalibrated, setHideCalibrated] = useState(false);
  const [filters, setFilters] = useState<ExerciseFilters>(EMPTY_FILTERS);

  // `useFocusEffect` (not a plain `useEffect`) is required here: the
  // root layout's Stack keeps this screen mounted (not unmounted)
  // while `/calibrate/[id]` is pushed on top of it, so a plain
  // mount-only effect would never re-run after `router.back()`
  // returns here, leaving `calibratedIds` stuck showing whatever was
  // calibrated *before* the user entered the calibration flow. Focus
  // fires on every return to this screen regardless of `exercises`'s
  // (stable) identity, so this re-queries AsyncStorage each time the
  // list becomes visible again — including right after a save.
  useFocusEffect(
    useCallback(() => {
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
    }, [exercises])
  );

  // Exactly the picked group, replacing any groups already selected, with
  // direct matches first, since filling a gap means calibrating an exercise
  // that works the group directly. The search is cleared, because leftover
  // text could hide the group's exercises with no hint why. Equipment and
  // hide-calibrated stay as they were: both still fit "what can I calibrate
  // next".
  function showGroup(muscleGroup: MuscleGroup) {
    setFilters((current) => ({
      ...current,
      searchQuery: '',
      muscleGroups: new Set<string>([muscleGroup]),
      primaryTierFirst: true,
    }));
  }

  // `exercises` is already in the default count-desc order, and every
  // filter keeps the order it's given, so nothing here re-sorts except the
  // single-target split inside `applyExerciseFilters`.
  const visibleExercises = useMemo(
    () =>
      applyExerciseFilters(exercises, filters).filter(
        (exercise) => !(hideCalibrated && calibratedIds.has(exercise.id))
      ),
    [exercises, filters, hideCalibrated, calibratedIds]
  );

  return (
    <View style={styles.container}>
      <View style={styles.controls}>
        <CalibrationCoverage calibratedIds={calibratedIds} exercises={exercises} onShowGroup={showGroup} />
        <ExerciseFilterControls exercises={exercises} filters={filters} onChange={setFilters}>
          <View style={styles.toggleRow}>
            <Text style={styles.toggleLabel}>Hide calibrated</Text>
            <Switch accessibilityLabel="Hide calibrated" value={hideCalibrated} onValueChange={setHideCalibrated} />
          </View>
        </ExerciseFilterControls>
      </View>
      <ExerciseList
        exercises={visibleExercises}
        calibratedIds={calibratedIds}
        onExercisePress={(exercise) => router.push(`/calibrate/${exercise.id}`)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  controls: {
    padding: 16,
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
