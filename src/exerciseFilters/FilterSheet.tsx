import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { applyFilters } from './filters';
import type { ExerciseFilters } from './filters';
import { colors, typography } from '@/constants/theme';
import { displayName } from '@/data/displayNames';
import { getEquipmentOptions } from '@/data/exerciseOptions';
import type { Exercise } from '@/data/exercises';
import { toggleInSet } from '@/data/toggleInSet';
import { MUSCLE_GROUPS } from '@/muscleGroupTiers';

type Props = {
  visible: boolean;
  onClose: () => void;
  /** Every exercise in the app, for the kinds of equipment to choose from. */
  allExercises: Exercise[];
  /** The exercises being narrowed. */
  exercises: Exercise[];
  filters: ExerciseFilters;
  onChange: (filters: ExerciseFilters) => void;
  /** The muscle group every exercise here already works, so it isn't offered. */
  muscleGroup?: string;
  /** Puts the gym's equipment back. Missing when there's nothing to put back. */
  onAddGym?: () => void;
};

/** Every filter there is to choose, sliding up over the list. Choices apply straight away. */
export function FilterSheet({
  visible,
  onClose,
  allExercises,
  exercises,
  filters,
  onChange,
  muscleGroup,
  onAddGym,
}: Props) {
  const left = applyFilters(exercises, filters).length;

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose} testID="filters">
      <View style={styles.sheet}>
        <View style={styles.header}>
          <Text style={styles.title}>Filters</Text>
          <Pressable onPress={onClose} accessibilityRole="button" accessibilityLabel="Done" hitSlop={8}>
            <Text style={styles.title}>Done</Text>
          </Pressable>
        </View>
        <ScrollView contentContainerStyle={styles.content}>
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Also works</Text>
            <Text style={styles.help}>Find exercises that hit another muscle group too, even indirectly.</Text>
            <View style={styles.chips}>
              {MUSCLE_GROUPS.filter((group) => group !== muscleGroup).map((group) => {
                const selected = filters.muscleGroups.has(group);
                // What would be left with it chosen, so a dead end shows before it's tapped.
                const count = applyFilters(exercises, {
                  ...filters,
                  muscleGroups: new Set([...filters.muscleGroups, group]),
                }).length;
                return (
                  <Chip
                    key={group}
                    text={`${displayName(group)} ${count}`}
                    label={`Also works ${displayName(group)}, ${count} left`}
                    selected={selected}
                    faded={count === 0 && !selected}
                    onPress={() => onChange({ ...filters, muscleGroups: toggleInSet(filters.muscleGroups, group) })}
                  />
                );
              })}
            </View>
          </View>
          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <Text style={[styles.sectionTitle, styles.grow]}>Equipment</Text>
              {onAddGym && (
                <Pressable onPress={onAddGym} accessibilityRole="button" hitSlop={8}>
                  <Text style={styles.link}>Add my gym</Text>
                </Pressable>
              )}
              {filters.equipment.size > 0 && (
                <Pressable
                  onPress={() => onChange({ ...filters, equipment: new Set() })}
                  accessibilityRole="button"
                  accessibilityLabel="Clear equipment"
                  hitSlop={8}
                >
                  <Text style={styles.link}>Clear</Text>
                </Pressable>
              )}
            </View>
            <Text style={styles.help}>
              {filters.equipment.size > 0 ? 'Only exercises that use one of these.' : 'Any equipment.'}
            </Text>
            <View style={styles.chips}>
              {getEquipmentOptions(allExercises).map((type) => (
                <Chip
                  key={type}
                  text={displayName(type)}
                  label={displayName(type)}
                  selected={filters.equipment.has(type)}
                  onPress={() => onChange({ ...filters, equipment: toggleInSet(filters.equipment, type) })}
                />
              ))}
            </View>
          </View>
          <Pressable onPress={onClose} accessibilityRole="button" style={styles.show}>
            <Text style={styles.showText}>{`Show ${left} ${left === 1 ? 'exercise' : 'exercises'}`}</Text>
          </Pressable>
        </ScrollView>
      </View>
    </Modal>
  );
}

type ChipProps = { text: string; label: string; selected: boolean; faded?: boolean; onPress: () => void };

function Chip({ text, label, selected, faded = false, onPress }: ChipProps) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected }}
      style={[styles.chip, selected && styles.chipSelected, faded && styles.faded]}
    >
      <Text style={[styles.chipText, selected && styles.chipTextSelected]}>{text}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  sheet: {
    flex: 1,
    backgroundColor: colors.background,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 8,
  },
  title: {
    ...typography.cardTitle,
    color: colors.text,
  },
  content: {
    padding: 16,
    paddingBottom: 32,
    gap: 24,
  },
  section: {
    gap: 8,
  },
  sectionHeader: {
    flexDirection: 'row',
    gap: 16,
  },
  sectionTitle: {
    ...typography.label,
    color: colors.text,
    fontWeight: '600',
  },
  grow: {
    flex: 1,
  },
  help: {
    ...typography.label,
    color: colors.textMuted,
  },
  link: {
    ...typography.label,
    color: colors.selected,
    fontWeight: '600',
  },
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  chip: {
    backgroundColor: colors.filterChip.background,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  chipSelected: {
    backgroundColor: colors.filterChip.backgroundSelected,
  },
  faded: {
    opacity: 0.4,
  },
  chipText: {
    ...typography.label,
    color: colors.filterChip.text,
    fontWeight: '600',
  },
  chipTextSelected: {
    color: colors.filterChip.textSelected,
  },
  show: {
    alignItems: 'center',
    backgroundColor: colors.text,
    borderRadius: 10,
    paddingVertical: 14,
  },
  showText: {
    ...typography.label,
    color: colors.cardBackground,
    fontWeight: '600',
  },
});
