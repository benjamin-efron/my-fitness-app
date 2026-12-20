import { useEffect, useRef } from 'react';
import type { ReactElement } from 'react';
import { SectionList, StyleSheet, Text } from 'react-native';
import { router } from 'expo-router';

import { ExerciseCard } from '@/components/ExerciseCard';
import { colors, typography } from '@/constants/theme';
import type { CalibrationResult } from '@/data/calibrationStorage';
import type { Exercise } from '@/data/exercises';

type Props = {
  /** Sections with no exercises are left out. A section with no title shows only its exercises. */
  sections: { title?: string; exercises: Exercise[] }[];
  calibrations: ReadonlyMap<string, CalibrationResult>;
  /** Shown above the exercises, and scrolls with them. */
  header?: ReactElement;
  /** Shown when there are no exercises at all. */
  empty?: string;
  /** The list goes back to the top whenever this changes, such as the filters in use. */
  topWhenChanged?: unknown;
};

/** Calibration's exercises in titled sections. Tapping one opens its calibration. */
export function ExerciseSections({ sections, calibrations, header, empty, topWhenChanged }: Props) {
  const list = useRef<SectionList<Exercise>>(null);

  // A list that gets shorter while it's scrolled far down could otherwise look empty.
  useEffect(() => {
    list.current?.getScrollResponder()?.scrollTo({ y: 0, animated: false });
  }, [topWhenChanged]);

  return (
    <SectionList<Exercise, { title?: string }>
      ref={list}
      style={styles.list}
      contentContainerStyle={styles.content}
      sections={sections
        .filter(({ exercises }) => exercises.length > 0)
        .map(({ title, exercises }) => ({ key: title ?? 'untitled', title, data: exercises }))}
      keyExtractor={(exercise) => exercise.id}
      renderItem={({ item }) => (
        <ExerciseCard
          exercise={item}
          calibration={calibrations.get(item.id)}
          onPress={() => router.navigate({ pathname: '/calibrate/[id]', params: { id: item.id } })}
        />
      )}
      renderSectionHeader={({ section }) =>
        section.title ? <Text style={styles.title}>{section.title}</Text> : null
      }
      stickySectionHeadersEnabled={false}
      ListHeaderComponent={header}
      ListEmptyComponent={empty ? <Text style={styles.empty}>{empty}</Text> : undefined}
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode="on-drag"
    />
  );
}

const styles = StyleSheet.create({
  list: {
    flex: 1,
    backgroundColor: colors.background,
  },
  content: {
    padding: 16,
    gap: 12,
  },
  title: {
    ...typography.label,
    color: colors.text,
    fontWeight: '600',
    marginTop: 4,
  },
  empty: {
    ...typography.label,
    color: colors.textMuted,
  },
});
