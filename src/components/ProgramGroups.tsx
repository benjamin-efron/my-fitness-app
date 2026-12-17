import { useMemo } from 'react';
import { router } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { colors, typography } from '@/constants/theme';
import { displayName } from '@/data/displayNames';
import type { Exercise } from '@/data/exercises';
import type { Program } from '@/data/programStorage';
import { drillInRows, setsLine, TierBar, tierLabel } from '@/muscleGroupTiers';
import type { DrillInRow } from '@/muscleGroupTiers';

type Props = {
  program: Program;
  exercises: Exercise[];
};

/** Program's Muscle groups tab: all 12, with the ones that have no tier yet at the top. Each opens its own page. */
export function ProgramGroups({ program, exercises }: Props) {
  const rows = useMemo(() => drillInRows(program.exercises, exercises), [program, exercises]);

  function section(title: string, testID: string, groups: DrillInRow[]) {
    if (groups.length === 0) {
      return null;
    }
    return (
      <View style={styles.section} testID={testID}>
        <Text style={styles.sectionTitle}>{title}</Text>
        {groups.map((row) => (
          <Pressable
            key={row.muscleGroup}
            onPress={() => router.navigate({ pathname: '/program/group/[group]', params: { group: row.muscleGroup } })}
            accessibilityRole="button"
            style={({ pressed }) => [styles.row, pressed && styles.pressed]}
            testID={`group-row-${row.muscleGroup}`}
          >
            <View style={styles.rowHeader}>
              <Text style={styles.name}>{displayName(row.muscleGroup)}</Text>
              <Text style={styles.detail}>{tierLabel(row.currentTier)}</Text>
            </View>
            <TierBar tier={row} testIDPrefix="group" />
            <Text style={styles.detail}>{setsLine(row)}</Text>
          </Pressable>
        ))}
      </View>
    );
  }

  return (
    <ScrollView contentContainerStyle={styles.content}>
      {section('Needs sets', 'needs-sets', rows.filter((row) => row.currentTier === 0))}
      {section('Has sets', 'has-sets', rows.filter((row) => row.currentTier > 0))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: {
    padding: 16,
    gap: 20,
  },
  section: {
    gap: 8,
  },
  sectionTitle: {
    ...typography.cardTitle,
    color: colors.text,
  },
  row: {
    backgroundColor: colors.cardBackground,
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 12,
    gap: 6,
  },
  pressed: {
    opacity: 0.6,
  },
  rowHeader: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    gap: 8,
  },
  name: {
    ...typography.cardTitle,
    color: colors.text,
  },
  detail: {
    ...typography.label,
    color: colors.textMuted,
  },
});
