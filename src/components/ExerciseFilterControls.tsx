import { useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Switch, Text, TextInput, View } from 'react-native';

import { colors, typography } from '@/constants/theme';
import { displayName } from '@/data/displayNames';
import { toggleInSet } from '@/data/exerciseFilters';
import type { ExerciseFilters } from '@/data/exerciseFilters';
import { getEquipmentOptions, getMuscleGroupOptions } from '@/data/exerciseOptions';
import type { Exercise } from '@/data/exercises';

type Props = {
  /** Every exercise the list can show; the filter options are drawn from these. */
  exercises: Exercise[];
  filters: ExerciseFilters;
  onChange: (filters: ExerciseFilters) => void;
  /**
   * Whether a gym is saved. With one, a "My gym only" switch for
   * `filters.gymOnly` sits under the search field, above the screen's own
   * toggle; without one it isn't shown, since there's nothing to narrow to.
   */
  hasGym?: boolean;
  /** A screen's own toggle (such as "Hide calibrated"), shown under the search field. */
  children?: ReactNode;
};

type PanelKey = 'muscleGroups' | 'equipment';

type Panel = {
  key: PanelKey;
  title: string;
  options: string[];
  /** The chip's accessibility label for an option, unchanged from the old pills. */
  chipLabel: (name: string) => string;
};

/**
 * What a filter button says is selected: "Any", one or two names, or the
 * first name and how many more ("Chest +2"), which fits a half-width
 * button. Names follow `options` (the panel's order), not the order they
 * were tapped, so the summary doesn't depend on tap history.
 */
function summarizeSelection(options: string[], selected: ReadonlySet<string>): string {
  const names = options.filter((option) => selected.has(option)).map(displayName);
  if (names.length === 0) {
    return 'Any';
  }
  if (names.length <= 2) {
    return names.join(', ');
  }
  return `${names[0]} +${names.length - 1}`;
}

function withSelection(filters: ExerciseFilters, key: PanelKey, selection: ReadonlySet<string>): ExerciseFilters {
  return key === 'muscleGroups' ? { ...filters, muscleGroups: selection } : { ...filters, equipment: selection };
}

/**
 * The search field and filters shared by the `/calibrate` list and the
 * Program Builder exercise picker, so the two can't drift apart. The
 * filter state is owned by the screen and passed in (see
 * `ExerciseFilters`); `applyExerciseFilters` turns it into the visible
 * list. Chips show readable names, while the selected values stay the
 * raw ids.
 *
 * Each filter is a button that names it and says what's picked, and
 * opens a panel below with every option at once as wrapping chips. Only
 * one panel is open at a time, so the list stays in view underneath.
 * Which panel is open is this component's own state: it's how the
 * controls look, not what they filter, so screens don't need it.
 */
export function ExerciseFilterControls({ exercises, filters, onChange, hasGym = false, children }: Props) {
  const [openPanel, setOpenPanel] = useState<PanelKey | null>(null);

  const panels = useMemo<Panel[]>(
    () => [
      {
        key: 'muscleGroups',
        title: 'Muscles',
        options: getMuscleGroupOptions(exercises),
        chipLabel: (name) => `Filter by ${name}`,
      },
      {
        key: 'equipment',
        title: 'Equipment',
        options: getEquipmentOptions(exercises),
        chipLabel: (name) => `Filter by equipment: ${name}`,
      },
    ],
    [exercises]
  );

  const open = panels.find((panel) => panel.key === openPanel);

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
      {hasGym && (
        <View style={styles.toggleRow}>
          <Text style={styles.toggleLabel}>My gym only</Text>
          <Switch
            accessibilityLabel="My gym only"
            value={filters.gymOnly}
            onValueChange={(gymOnly) => onChange({ ...filters, gymOnly })}
          />
        </View>
      )}
      {children}
      <View style={styles.buttonRow}>
        {panels.map((panel) => {
          const active = filters[panel.key].size > 0;
          const expanded = openPanel === panel.key;
          const summary = summarizeSelection(panel.options, filters[panel.key]);
          return (
            <Pressable
              key={panel.key}
              onPress={() => setOpenPanel(expanded ? null : panel.key)}
              accessibilityRole="button"
              accessibilityLabel={panel.title}
              accessibilityValue={{ text: summary }}
              accessibilityState={{ selected: active, expanded }}
              style={[styles.filterButton, active && styles.filterButtonActive, expanded && styles.filterButtonOpen]}
            >
              <View style={styles.filterButtonText}>
                <Text style={[styles.filterButtonTitle, active && styles.textOnActive]}>{panel.title}</Text>
                <Text style={[styles.filterButtonSummary, active && styles.textOnActive]} numberOfLines={1}>
                  {summary}
                </Text>
              </View>
              <Text style={[styles.chevron, active && styles.textOnActive]}>{expanded ? '▴' : '▾'}</Text>
            </Pressable>
          );
        })}
      </View>
      {open && (
        <FilterPanel
          panel={open}
          selection={filters[open.key]}
          onSelectionChange={(selection) => onChange(withSelection(filters, open.key, selection))}
          onClose={() => setOpenPanel(null)}
        />
      )}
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
    </View>
  );
}

type FilterPanelProps = {
  panel: Panel;
  selection: ReadonlySet<string>;
  onSelectionChange: (selection: ReadonlySet<string>) => void;
  onClose: () => void;
};

/** Every option of one filter as wrapping chips, with Clear (only when something's picked) and Done. */
function FilterPanel({ panel, selection, onSelectionChange, onClose }: FilterPanelProps) {
  const lowerTitle = panel.title.toLowerCase();
  return (
    <View style={styles.panel}>
      <View style={styles.chipGrid}>
        {panel.options.map((option) => {
          const selected = selection.has(option);
          const name = displayName(option);
          return (
            <Pressable
              key={option}
              onPress={() => onSelectionChange(toggleInSet(selection, option))}
              accessibilityRole="button"
              accessibilityLabel={panel.chipLabel(name)}
              accessibilityState={{ selected }}
              style={[styles.chip, selected && styles.chipSelected]}
            >
              <Text style={[styles.chipText, selected && styles.chipTextSelected]}>{name}</Text>
            </Pressable>
          );
        })}
      </View>
      <View style={styles.panelActions}>
        {selection.size > 0 && (
          <Pressable
            onPress={() => onSelectionChange(new Set())}
            accessibilityRole="button"
            accessibilityLabel={`Clear ${lowerTitle} filter`}
            hitSlop={8}
          >
            <Text style={styles.panelActionText}>Clear</Text>
          </Pressable>
        )}
        <Pressable
          onPress={onClose}
          accessibilityRole="button"
          accessibilityLabel="Done"
          hitSlop={8}
        >
          <Text style={[styles.panelActionText, styles.panelDoneText]}>Done</Text>
        </Pressable>
      </View>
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
  buttonRow: {
    flexDirection: 'row',
    gap: 8,
  },
  filterButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: colors.cardBackground,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: colors.cardBackground,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  filterButtonActive: {
    backgroundColor: colors.filterChip.backgroundSelected,
    borderColor: colors.filterChip.backgroundSelected,
  },
  filterButtonOpen: {
    borderColor: colors.text,
  },
  filterButtonText: {
    flex: 1,
  },
  filterButtonTitle: {
    ...typography.badge,
    color: colors.textMuted,
  },
  filterButtonSummary: {
    fontSize: 15,
    color: colors.text,
  },
  textOnActive: {
    color: colors.filterChip.textSelected,
  },
  chevron: {
    fontSize: 13,
    color: colors.textMuted,
  },
  panel: {
    backgroundColor: colors.cardBackground,
    borderRadius: 10,
    padding: 12,
    gap: 12,
  },
  chipGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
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
  panelActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 20,
  },
  panelActionText: {
    ...typography.label,
    color: colors.text,
  },
  panelDoneText: {
    fontWeight: '600',
  },
});
