import { useEffect, useMemo, useState } from 'react';
import { router, Stack } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';

import { ExerciseSections } from '@/components/ExerciseSections';
import { colors, typography } from '@/constants/theme';
import { calibrationEquipment } from '@/data/calibrationFilters';
import { displayName } from '@/data/displayNames';
import { sortByMuscleCountDesc } from '@/data/exerciseOrder';
import { loadExercises } from '@/data/exercises';
import type { Exercise } from '@/data/exercises';
import { applyFilters, NO_FILTERS, searchByName } from '@/exerciseFilters';
import { useCalibrations } from '@/hooks/useCalibrations';
import { coverageRows } from '@/muscleGroupTiers';
import type { CoverageRow } from '@/muscleGroupTiers';

/** Such as "1 direct · 2 indirect", leaving out whichever is 0. */
function counts({ direct, indirect }: CoverageRow, separator = ' · '): string {
  return [direct > 0 && `${direct} direct`, indirect > 0 && `${indirect} indirect`].filter(Boolean).join(separator);
}

/**
 * `/calibrate`: the 12 muscle groups and how many calibrated exercises work
 * each, with any that nothing works first. Each opens its exercises. Searching
 * shows matches from every exercise instead.
 */
export default function CalibrationScreen() {
  const [exercises] = useState<Exercise[]>(() => sortByMuscleCountDesc(loadExercises()));
  const [query, setQuery] = useState('');
  const { calibrations, gymEquipment } = useCalibrations(exercises);

  // Only when Calibration is opened, not on coming back from a muscle group.
  useEffect(() => {
    calibrationEquipment.forget();
  }, []);

  const rows = useMemo(
    () => calibrations && coverageRows(exercises.filter((exercise) => calibrations.has(exercise.id))),
    [calibrations, exercises]
  );
  const uncovered = rows?.filter((row) => row.direct + row.indirect === 0) ?? [];
  const covered = rows?.filter((row) => row.direct + row.indirect > 0) ?? [];

  function results() {
    const found = searchByName(exercises, query);
    const gymCan = gymEquipment ? applyFilters(found, { ...NO_FILTERS, equipment: gymEquipment }) : found;
    return [
      { exercises: gymCan },
      {
        title: "Needs equipment your gym doesn't have",
        exercises: found.filter((exercise) => !gymCan.includes(exercise)),
      },
    ];
  }

  return (
    <View style={styles.screen}>
      <Stack.Screen options={{ title: 'Calibration' }} />
      <TextInput
        style={styles.search}
        placeholder="Search all exercises"
        placeholderTextColor={colors.textMuted}
        value={query}
        onChangeText={setQuery}
        returnKeyType="done"
        clearButtonMode="while-editing"
        accessibilityLabel="Search all exercises"
      />
      {calibrations && query.trim() !== '' ? (
        <ExerciseSections
          sections={results()}
          calibrations={calibrations}
          empty={`No exercise has “${query.trim()}” in its name.`}
          topWhenChanged={query}
        />
      ) : (
        <ScrollView contentContainerStyle={styles.content} keyboardDismissMode="on-drag" keyboardShouldPersistTaps="handled">
          {uncovered.length > 0 && (
            <View style={styles.section} testID="uncovered-groups">
              <Text style={styles.title}>{`Not covered yet (${uncovered.length})`}</Text>
              <Text style={styles.help}>Pick one to find an exercise for it. Most exercises cover several.</Text>
              <GroupRows rows={uncovered} />
            </View>
          )}
          {covered.length > 0 && (
            <View style={styles.section} testID="covered-groups">
              <Text style={styles.title}>{uncovered.length > 0 ? 'Covered' : 'Muscle groups'}</Text>
              <GroupRows rows={covered} />
            </View>
          )}
        </ScrollView>
      )}
    </View>
  );
}

function GroupRows({ rows }: { rows: CoverageRow[] }) {
  return (
    <View style={styles.card}>
      {rows.map((row, index) => {
        const name = displayName(row.muscleGroup);
        return (
          <Pressable
            key={row.muscleGroup}
            onPress={() => router.navigate({ pathname: '/calibrate/group/[group]', params: { group: row.muscleGroup } })}
            accessibilityRole="button"
            accessibilityLabel={[name, counts(row, ', ')].filter(Boolean).join(', ')}
            testID={`calibration-group-${row.muscleGroup}`}
            style={({ pressed }) => [styles.row, index > 0 && styles.divided, pressed && styles.pressed]}
          >
            <Text style={styles.name}>{name}</Text>
            <Text style={styles.counts}>{counts(row)}</Text>
            <Text style={styles.chevron}>›</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.background,
  },
  search: {
    backgroundColor: colors.cardBackground,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    margin: 16,
    marginBottom: 0,
    fontSize: 15,
    color: colors.text,
  },
  content: {
    padding: 16,
    gap: 20,
  },
  section: {
    gap: 8,
  },
  title: {
    ...typography.label,
    color: colors.text,
    fontWeight: '600',
  },
  help: {
    ...typography.label,
    color: colors.textMuted,
  },
  card: {
    backgroundColor: colors.cardBackground,
    borderRadius: 12,
    overflow: 'hidden',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  divided: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.filterChip.background,
  },
  pressed: {
    opacity: 0.6,
  },
  name: {
    fontSize: 15,
    fontWeight: '600',
    color: colors.text,
    flex: 1,
  },
  counts: {
    ...typography.label,
    color: colors.textMuted,
  },
  chevron: {
    fontSize: 18,
    color: colors.textMuted,
  },
});
