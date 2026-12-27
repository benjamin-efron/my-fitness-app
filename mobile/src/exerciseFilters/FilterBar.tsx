import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { applyFilters, NO_FILTERS } from './filters';
import type { ExerciseFilters } from './filters';
import { FilterSheet } from './FilterSheet';
import { colors, typography } from '@/constants/theme';
import { displayName } from '@/data/displayNames';
import { getEquipmentOptions } from '@/data/exerciseOptions';
import type { Exercise } from '@/data/exercises';
import { toggleInSet } from '@/data/toggleInSet';
import { MUSCLE_GROUPS } from '@/muscleGroupTiers';

type Props = {
  /** Every exercise in the app, for the kinds of equipment to choose from. */
  allExercises: Exercise[];
  /** The exercises being narrowed, after any search and before any filter. */
  exercises: Exercise[];
  filters: ExerciseFilters;
  onChange: (filters: ExerciseFilters) => void;
  /** What the saved gym can use, or `null` with none saved. */
  gymEquipment: ReadonlySet<string> | null;
  /** The muscle group the list is about. It isn't a filter, so it's never shown as one or offered. */
  muscleGroup?: string;
};

/**
 * What goes above a list of exercises that can be filtered: how many are left,
 * each filter in use as a label that removes it when tapped, and the ways to
 * add more. The list itself belongs to the screen, which narrows it with
 * `applyFilters`.
 */
export function FilterBar({ allExercises, exercises, filters, onChange, gymEquipment, muscleGroup }: Props) {
  const [open, setOpen] = useState(false);
  const left = applyFilters(exercises, filters).length;

  const gymIsMissing = gymEquipment !== null && [...gymEquipment].some((type) => !filters.equipment.has(type));
  const addGym = gymIsMissing
    ? () => onChange({ ...filters, equipment: new Set([...filters.equipment, ...gymEquipment]) })
    : undefined;

  const labels = [
    ...MUSCLE_GROUPS.filter((group) => filters.muscleGroups.has(group)).map((group) => ({
      text: `Also ${displayName(group).toLowerCase()}`,
      without: { ...filters, muscleGroups: toggleInSet(filters.muscleGroups, group) },
    })),
    ...getEquipmentOptions(allExercises)
      .filter((type) => filters.equipment.has(type))
      .map((type) => ({
        text: displayName(type),
        without: { ...filters, equipment: toggleInSet(filters.equipment, type) },
      })),
  ];

  return (
    <View style={styles.container}>
      <View style={styles.row}>
        <Text style={styles.count}>{`${left} ${left === 1 ? 'exercise' : 'exercises'}`}</Text>
        {addGym && (
          <Pressable onPress={addGym} accessibilityRole="button" accessibilityLabel="Add my gym" style={styles.button}>
            <Text style={styles.buttonText}>+ My gym</Text>
          </Pressable>
        )}
        <Pressable onPress={() => setOpen(true)} accessibilityRole="button" style={styles.button}>
          <Text style={styles.buttonText}>Filters</Text>
        </Pressable>
      </View>
      {labels.length > 0 && (
        <View style={styles.labels}>
          {labels.map(({ text, without }) => (
            <Pressable
              key={text}
              onPress={() => onChange(without)}
              accessibilityRole="button"
              accessibilityLabel={`Remove ${text}`}
              style={styles.label}
            >
              <Text style={styles.labelText}>{`${text} ✕`}</Text>
            </Pressable>
          ))}
          {labels.length > 1 && (
            <Pressable
              onPress={() => onChange(NO_FILTERS)}
              accessibilityRole="button"
              accessibilityLabel="Clear filters"
              style={[styles.label, styles.clear]}
            >
              <Text style={styles.clearText}>Clear</Text>
            </Pressable>
          )}
        </View>
      )}
      {left === 0 && exercises.length > 0 && <Text style={styles.none}>No exercises match these filters.</Text>}
      <FilterSheet
        visible={open}
        onClose={() => setOpen(false)}
        allExercises={allExercises}
        exercises={exercises}
        filters={filters}
        onChange={onChange}
        muscleGroup={muscleGroup}
        onAddGym={addGym}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: 12,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  count: {
    ...typography.label,
    color: colors.textMuted,
    flex: 1,
  },
  button: {
    backgroundColor: colors.cardBackground,
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  buttonText: {
    ...typography.label,
    color: colors.text,
    fontWeight: '600',
  },
  labels: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  label: {
    backgroundColor: colors.filterChip.backgroundSelected,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  labelText: {
    ...typography.label,
    color: colors.filterChip.textSelected,
    fontWeight: '600',
  },
  clear: {
    backgroundColor: colors.filterChip.background,
  },
  clearText: {
    ...typography.label,
    color: colors.filterChip.text,
    fontWeight: '600',
  },
  none: {
    ...typography.label,
    color: colors.text,
  },
});
