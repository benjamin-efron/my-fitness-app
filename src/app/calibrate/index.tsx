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
import { availableEquipment } from '@/data/gym';
import { getGym } from '@/data/gymStorage';
import { CalibrationCoverage } from '@/muscleGroupTiers';
import type { MuscleGroup } from '@/muscleGroupTiers';

/**
 * `/calibrate` — the exercise list from spec.md's "1. Exercise list".
 * Owns "what to render": loading the exercise data, the default
 * sort, resolving calibration status, and narrowing/re-sorting the
 * list via the shared search and filters (`ExerciseFilterControls`,
 * also used by the program's exercise picker) plus this screen's own
 * hide-calibrated toggle. Above the controls, `CalibrationCoverage`
 * summarizes which muscle groups the calibrated exercises cover, and a
 * group picked in its sheet becomes the list's only muscle group filter.
 * Rendering itself ("how to render it") is `ExerciseList`, which only
 * ever sees the already-filtered/sorted list — it stays unaware that
 * filtering exists. The equipment filter is transient/derived only;
 * the equipment the user actually has is the saved gym (see
 * `openspec/specs/my-gym/spec.md`), which "My gym only" narrows to.
 */
export default function CalibrateList() {
  const [exercises] = useState<Exercise[]>(() => sortByMuscleCountDesc(loadExercises()));
  const [calibratedIds, setCalibratedIds] = useState<ReadonlySet<string>>(new Set());
  const [hideCalibrated, setHideCalibrated] = useState(false);
  const [filters, setFilters] = useState<ExerciseFilters>(EMPTY_FILTERS);
  const [gymEquipment, setGymEquipment] = useState<ReadonlySet<string> | null | undefined>(undefined);

  // `useFocusEffect` (not a plain `useEffect`) is required here: the
  // root layout's Stack keeps this screen mounted (not unmounted)
  // while `/calibrate/[id]` is pushed on top of it, so a plain
  // mount-only effect would never re-run after `router.back()`
  // returns here, leaving `calibratedIds` stuck showing whatever was
  // calibrated *before* the user entered the calibration flow. Focus
  // fires on every return to this screen regardless of `exercises`'s
  // (stable) identity, so this re-queries AsyncStorage each time the
  // list becomes visible again — including right after a save. The gym
  // is read here too, so one saved on the My Gym screen takes effect on
  // return, and set in the same update. Until the first read finishes,
  // `gymEquipment` is `undefined` and the list is empty, so it never shows
  // every exercise and then narrows; on later visits the last value stays.
  useFocusEffect(
    useCallback(() => {
      let cancelled = false;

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
    }, [exercises])
  );

  // Exactly the picked group, replacing any groups already selected, with
  // direct matches first, since filling a gap means calibrating an exercise
  // that works the group directly. The search is cleared, because leftover
  // text could hide the group's exercises with no hint why. Equipment,
  // hide-calibrated and "My gym only" stay as they were: they all still fit
  // "what can I calibrate next".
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
      (gymEquipment === undefined ? ([] as Exercise[]) : applyExerciseFilters(exercises, filters, gymEquipment)).filter(
        (exercise) => !(hideCalibrated && calibratedIds.has(exercise.id))
      ),
    [exercises, filters, gymEquipment, hideCalibrated, calibratedIds]
  );

  return (
    <View style={styles.container}>
      <View style={styles.controls}>
        <CalibrationCoverage calibratedIds={calibratedIds} exercises={exercises} onShowGroup={showGroup} />
        <ExerciseFilterControls
          exercises={exercises}
          filters={filters}
          onChange={setFilters}
          hasGym={gymEquipment != null}
        >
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
