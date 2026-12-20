import { useMemo, useState } from 'react';
import { Stack, useLocalSearchParams } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { ExerciseSections } from '@/components/ExerciseSections';
import { Tabs } from '@/components/Tabs';
import { colors } from '@/constants/theme';
import { calibrationEquipment } from '@/data/calibrationFilters';
import { displayName } from '@/data/displayNames';
import { sortByMuscleCountDesc } from '@/data/exerciseOrder';
import { loadExercises } from '@/data/exercises';
import type { Exercise } from '@/data/exercises';
import { applyFilters, FilterBar, useExerciseFilters, works, worksDirectly } from '@/exerciseFilters';
import { useCalibrations } from '@/hooks/useCalibrations';

/**
 * `/calibrate/group/[group]`: the exercises that work one muscle group, with a
 * tab for the ones still to calibrate, which can be filtered, and one for the
 * calibrated ones. It opens on the first, and stays there after a calibration
 * so several can be done in a row.
 */
export default function CalibrationGroupScreen() {
  const { group } = useLocalSearchParams<{ group: string }>();
  const [allExercises] = useState<Exercise[]>(() => sortByMuscleCountDesc(loadExercises()));
  const [tab, setTab] = useState<'todo' | 'calibrated'>('todo');
  const { calibrations } = useCalibrations(allExercises);
  const { filters, gymEquipment, changeFilters } = useExerciseFilters(calibrationEquipment);

  const exercises = useMemo(() => allExercises.filter((exercise) => works(exercise, group)), [allExercises, group]);
  const calibrated = exercises.filter((exercise) => calibrations?.has(exercise.id));
  const todo = exercises.filter((exercise) => !calibrations?.has(exercise.id));

  const sections = (shown: Exercise[]) => [
    { title: 'Works it directly', exercises: shown.filter((exercise) => worksDirectly(exercise, group)) },
    { title: 'Works it indirectly', exercises: shown.filter((exercise) => !worksDirectly(exercise, group)) },
  ];

  return (
    <View style={styles.screen}>
      <Stack.Screen options={{ title: displayName(group) }} />
      {calibrations && filters && (
        <>
          <Tabs
            tabs={[
              { key: 'todo', title: 'Not calibrated' },
              { key: 'calibrated', title: `Calibrated (${calibrated.length})` },
            ]}
            selected={tab}
            onSelect={setTab}
          />
          {tab === 'todo' ? (
            <ExerciseSections
              key="todo"
              sections={sections(applyFilters(todo, filters))}
              calibrations={calibrations}
              topWhenChanged={filters}
              header={
                <FilterBar
                  allExercises={allExercises}
                  exercises={todo}
                  filters={filters}
                  onChange={changeFilters}
                  gymEquipment={gymEquipment}
                  muscleGroup={group}
                />
              }
            />
          ) : (
            <ExerciseSections
              key="calibrated"
              sections={sections(calibrated)}
              calibrations={calibrations}
              empty="Nothing calibrated for this muscle group yet."
            />
          )}
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.background,
  },
});
