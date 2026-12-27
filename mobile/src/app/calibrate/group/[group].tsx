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
import {
  applyFilters,
  FilterBar,
  searchByName,
  SearchField,
  useExerciseFilters,
  works,
  worksDirectly,
} from '@/exerciseFilters';
import { useCalibrations } from '@/hooks/useCalibrations';

/**
 * `/calibrate/group/[group]`: the exercises that work one muscle group, with a
 * tab for the ones still to calibrate, which can be filtered, and one for the
 * calibrated ones. It opens on the first, and stays there after a calibration
 * so several can be done in a row. One search above the tabs narrows both, and
 * lasts until the user leaves the muscle group.
 */
export default function CalibrationGroupScreen() {
  const { group } = useLocalSearchParams<{ group: string }>();
  const [allExercises] = useState<Exercise[]>(() => sortByMuscleCountDesc(loadExercises()));
  const [tab, setTab] = useState<'todo' | 'calibrated'>('todo');
  const [query, setQuery] = useState('');
  const { calibrations } = useCalibrations(allExercises);
  const { filters, gymEquipment, changeFilters } = useExerciseFilters(calibrationEquipment);

  const exercises = useMemo(() => allExercises.filter((exercise) => works(exercise, group)), [allExercises, group]);
  const found = searchByName(exercises, query);
  const calibrated = found.filter((exercise) => calibrations?.has(exercise.id));
  const todo = found.filter((exercise) => !calibrations?.has(exercise.id));
  const searched = query.trim();

  // The same object until either changes, so coming back from a calibration doesn't scroll to the top.
  const narrowedBy = useMemo(() => ({ filters, query }), [filters, query]);

  const sections = (shown: Exercise[]) => [
    { title: 'Works it directly', exercises: shown.filter((exercise) => worksDirectly(exercise, group)) },
    { title: 'Works it indirectly', exercises: shown.filter((exercise) => !worksDirectly(exercise, group)) },
  ];

  return (
    <View style={styles.screen}>
      <Stack.Screen options={{ title: displayName(group) }} />
      <SearchField
        label={`Search ${displayName(group).toLowerCase()} exercises`}
        value={query}
        onChange={setQuery}
      />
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
              // With a match that the filters hide, the filter bar says why nothing is listed.
              empty={
                searched && todo.length === 0
                  ? `Nothing left to calibrate here has “${searched}” in its name.`
                  : undefined
              }
              topWhenChanged={narrowedBy}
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
              empty={
                searched
                  ? `Nothing calibrated here has “${searched}” in its name.`
                  : 'Nothing calibrated for this muscle group yet.'
              }
              topWhenChanged={query}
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
