import { useMemo, useState } from 'react';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { ProgramExerciseRow } from '@/components/ProgramExerciseRow';
import { UndoBar } from '@/components/UndoBar';
import { colors, typography } from '@/constants/theme';
import { displayName } from '@/data/displayNames';
import { loadExercises } from '@/data/exercises';
import { useProgram } from '@/hooks/useProgram';
import { effectiveLine, groupRows, setsLine, TierBar, tierBenefit, tierLabel } from '@/muscleGroupTiers';

/**
 * `/program/group/[group]`: one muscle group, with what its tier gives, how close the next one is
 * and the program's exercises that work it, to change them or add another.
 */
export default function MuscleGroupScreen() {
  const { group } = useLocalSearchParams<{ group: string }>();
  const [exercises] = useState(() => loadExercises());
  const { program, removal, undo } = useProgram();
  const row = useMemo(
    () => program && groupRows(program.exercises, exercises).find((candidate) => candidate.muscleGroup === group),
    [program, exercises, group]
  );

  function exerciseList(title: string, indirect: boolean) {
    const sources = row?.sources.filter((source) => source.indirect === indirect) ?? [];
    if (sources.length === 0) {
      return null;
    }
    return (
      <View style={styles.section} testID={indirect ? 'works-indirect' : 'works-direct'}>
        <Text style={styles.sectionTitle}>{title}</Text>
        {sources.map(({ exerciseId }) => {
          const exercise = exercises.find((candidate) => candidate.id === exerciseId);
          const target = program?.exercises.find((candidate) => candidate.exerciseId === exerciseId);
          return (
            exercise &&
            target && (
              <ProgramExerciseRow
                key={exerciseId}
                exercise={exercise}
                target={target}
                onPress={() => router.navigate({ pathname: '/program/exercise/[id]', params: { id: exerciseId } })}
              />
            )
          );
        })}
      </View>
    );
  }

  return (
    <View style={styles.screen}>
      <Stack.Screen options={{ title: displayName(group) }} />
      <ScrollView contentContainerStyle={styles.content}>
        {row && (
          <>
            <View style={styles.card}>
              <Text style={styles.tier}>{tierLabel(row.currentTier)}</Text>
              <Text style={styles.benefit}>{tierBenefit(row.currentTier)}</Text>
              <TierBar tier={row} testIDPrefix="group" />
              <Text style={styles.detail}>{effectiveLine(row)}</Text>
              {row.sources.length === 0 ? (
                <Text style={styles.nothing}>Nothing in your program works this yet.</Text>
              ) : (
                <Text style={styles.detail}>{setsLine(row)}</Text>
              )}
            </View>
            {exerciseList('Works it directly', false)}
            {exerciseList('Works it indirectly', true)}
            <Pressable
              onPress={() => router.navigate({ pathname: '/program/pick', params: { group } })}
              accessibilityRole="button"
              style={styles.addButton}
            >
              <Text style={styles.addText}>Add an exercise</Text>
            </Pressable>
          </>
        )}
      </ScrollView>
      <UndoBar removal={removal} onUndo={undo} />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.background,
  },
  content: {
    padding: 16,
    gap: 16,
  },
  card: {
    backgroundColor: colors.cardBackground,
    borderRadius: 12,
    padding: 16,
    gap: 6,
  },
  tier: {
    ...typography.cardTitle,
    color: colors.text,
  },
  benefit: {
    ...typography.label,
    color: colors.text,
  },
  detail: {
    ...typography.label,
    color: colors.textMuted,
  },
  nothing: {
    ...typography.label,
    color: colors.warning,
  },
  section: {
    gap: 8,
  },
  sectionTitle: {
    ...typography.label,
    color: colors.text,
    fontWeight: '600',
  },
  addButton: {
    alignItems: 'center',
    backgroundColor: colors.text,
    borderRadius: 10,
    paddingVertical: 14,
  },
  addText: {
    ...typography.label,
    color: colors.cardBackground,
    fontWeight: '600',
  },
});
