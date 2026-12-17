import { useRef, useState } from 'react';
import { router, Stack, useLocalSearchParams, useNavigation } from 'expo-router';
import { ScrollView, StyleSheet, Text } from 'react-native';

import { WeeklyTargetForm } from '@/components/WeeklyTargetForm';
import { colors, typography } from '@/constants/theme';
import { loadExercises } from '@/data/exercises';
import { EMPTY_PROGRAM, handOverRemoval, withoutExercise, withTarget } from '@/data/programChanges';
import { getProgram, saveProgram } from '@/data/programStorage';
import type { Program } from '@/data/programStorage';
import { useProgram } from '@/hooks/useProgram';

/**
 * `/program/exercise/[id]`: an exercise's weekly target, to add it to the
 * program, change it or remove it. Nothing is kept until it's saved. Opened
 * from the picker (`from=pick`), it closes both screens, since the user is
 * done picking.
 */
export default function WeeklyTargetScreen() {
  const { id, from } = useLocalSearchParams<{ id: string; from?: string }>();
  const [exercises] = useState(() => loadExercises());
  const { program } = useProgram();
  const navigation = useNavigation();
  // A second tap while saving would save twice and go back twice.
  const saving = useRef(false);
  const exercise = exercises.find((candidate) => candidate.id === id);

  function close() {
    if (!router.canGoBack()) {
      router.replace('/program');
    } else if (from === 'pick') {
      router.dismiss(2);
    } else {
      router.back();
    }
  }

  async function saveAndClose(update: (current: Program) => Program, removed?: string) {
    if (saving.current) {
      return;
    }
    saving.current = true;
    try {
      const before = (await getProgram()) ?? EMPTY_PROGRAM;
      await saveProgram(update(before));
      // The user may have gone back already, while it was saving.
      if (navigation.isFocused()) {
        if (removed) {
          handOverRemoval({ name: removed, before });
        }
        close();
      }
    } catch {
      // Nothing was saved, and the screen stays open to try again.
      saving.current = false;
    }
  }

  const saved = program?.exercises.find((target) => target.exerciseId === id);

  return (
    // The number pads have no return key, so a tap outside the fields or any
    // drag closes the keyboard, and its height is added to what scrolls so
    // Save can be reached above it (issue #5).
    <ScrollView
      testID="target-scroll"
      style={styles.screen}
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode="on-drag"
      automaticallyAdjustKeyboardInsets
    >
      <Stack.Screen options={{ title: 'Weekly target' }} />
      {!exercise && <Text style={styles.missing}>{"This exercise isn't in the app."}</Text>}
      {exercise && program && (
        <WeeklyTargetForm
          key={exercise.id}
          exercise={exercise}
          initialTarget={saved}
          programTargets={program.exercises}
          exercises={exercises}
          onSave={(target) => saveAndClose((current) => withTarget(current, target))}
          onRemove={saved && (() => saveAndClose((current) => withoutExercise(current, exercise.id), exercise.name))}
        />
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.background,
  },
  content: {
    padding: 16,
  },
  missing: {
    ...typography.label,
    color: colors.textMuted,
  },
});
