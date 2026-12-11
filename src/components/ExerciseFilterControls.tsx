import { useMemo } from 'react';
import type { ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, Switch, Text, TextInput, View } from 'react-native';

import { colors, typography } from '@/constants/theme';
import { displayName } from '@/data/displayNames';
import { sortByMuscleCountDesc, toggleInSet } from '@/data/exerciseFilters';
import type { ExerciseFilters } from '@/data/exerciseFilters';
import { getEquipmentOptions, getMuscleGroupOptions } from '@/data/exerciseOptions';
import type { Exercise } from '@/data/exercises';

type Props = {
  /** Every exercise the list can show; the filter options are drawn from these. */
  exercises: Exercise[];
  filters: ExerciseFilters;
  onChange: (filters: ExerciseFilters) => void;
  /** A screen's own toggle (such as "Hide calibrated"), shown right under the search field. */
  children?: ReactNode;
};

/**
 * The search field and filters shared by the `/calibrate` list and the
 * Program Builder exercise picker, so the two can't drift apart. The
 * state is owned by the screen and passed in (see `ExerciseFilters`);
 * `applyExerciseFilters` turns it into the visible list. Chips show
 * readable names, while the selected values stay the raw ids.
 */
export function ExerciseFilterControls({ exercises, filters, onChange, children }: Props) {
  // Options are drawn from one fixed order of the exercises, so the chips
  // line up the same on every screen whatever order the screen lists
  // exercises in (the picker keeps database order, the list sorts).
  const optionSource = useMemo(() => sortByMuscleCountDesc(exercises), [exercises]);
  const muscleGroupOptions = useMemo(() => getMuscleGroupOptions(optionSource), [optionSource]);
  const equipmentOptions = useMemo(() => getEquipmentOptions(optionSource), [optionSource]);

  return (
    <View style={styles.container}>
      <TextInput
        style={styles.searchInput}
        placeholder="Search exercises"
        placeholderTextColor={colors.textMuted}
        value={filters.searchQuery}
        onChangeText={(searchQuery) => onChange({ ...filters, searchQuery })}
        returnKeyType="done"
        clearButtonMode="while-editing"
        accessibilityLabel="Search exercises"
      />
      {children}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
        {muscleGroupOptions.map((group) => {
          const selected = filters.muscleGroups.has(group);
          return (
            <Pressable
              key={group}
              onPress={() => onChange({ ...filters, muscleGroups: toggleInSet(filters.muscleGroups, group) })}
              accessibilityRole="button"
              accessibilityLabel={`Filter by ${displayName(group)}`}
              accessibilityState={{ selected }}
              style={[styles.chip, selected && styles.chipSelected]}
            >
              <Text style={[styles.chipText, selected && styles.chipTextSelected]}>{displayName(group)}</Text>
            </Pressable>
          );
        })}
      </ScrollView>
      {filters.muscleGroups.size === 1 && (
        <View style={styles.toggleRow}>
          <Text style={styles.toggleLabel}>Secondary matches first</Text>
          <Switch
            accessibilityLabel="Secondary matches first"
            value={!filters.primaryTierFirst}
            onValueChange={(secondaryFirst) => onChange({ ...filters, primaryTierFirst: !secondaryFirst })}
          />
        </View>
      )}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
        {equipmentOptions.map((type) => {
          const selected = filters.equipment.has(type);
          return (
            <Pressable
              key={type}
              onPress={() => onChange({ ...filters, equipment: toggleInSet(filters.equipment, type) })}
              accessibilityRole="button"
              accessibilityLabel={`Filter by equipment: ${displayName(type)}`}
              accessibilityState={{ selected }}
              style={[styles.chip, selected && styles.chipSelected]}
            >
              <Text style={[styles.chipText, selected && styles.chipTextSelected]}>{displayName(type)}</Text>
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: 12,
  },
  searchInput: {
    backgroundColor: colors.cardBackground,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
    fontSize: 15,
    color: colors.text,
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
  chipRow: {
    gap: 8,
  },
  chip: {
    backgroundColor: colors.filterChip.background,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  chipSelected: {
    backgroundColor: colors.filterChip.backgroundSelected,
  },
  chipText: {
    ...typography.label,
    color: colors.filterChip.text,
  },
  chipTextSelected: {
    color: colors.filterChip.textSelected,
  },
});
