import { useCallback, useMemo, useRef } from 'react';
import { router, Stack, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { ExercisePicker } from '@/components/ExercisePicker';
import { colors } from '@/constants/theme';
import type { Exercise } from '@/data/exercises';
import { useProgram } from '@/hooks/useProgram';
import { MUSCLE_GROUPS } from '@/muscleGroupTiers';

/**
 * `/program/pick`: find an exercise to add. With `group`, it starts with only
 * the exercises that work that muscle group. One that's already in the
 * program opens its target, so it can't be added twice.
 */
export default function PickExerciseScreen() {
  const params = useLocalSearchParams<{ group?: string }>();
  const { program } = useProgram();
  const inProgramIds = useMemo(() => new Set(program?.exercises.map((target) => target.exerciseId)), [program]);

  // Only the first tap opens a target. A second one, before the first has
  // covered the list, would leave this screen open after adding.
  const opening = useRef(false);
  useFocusEffect(
    useCallback(() => {
      opening.current = false;
    }, [])
  );

  function open({ id }: Exercise) {
    if (!opening.current) {
      opening.current = true;
      router.navigate({ pathname: '/program/exercise/[id]', params: { id, from: 'pick' } });
    }
  }

  return (
    // A plain view, since the list inside scrolls on its own.
    <View style={styles.screen}>
      <Stack.Screen options={{ title: 'Pick an exercise' }} />
      <ExercisePicker
        inProgramIds={inProgramIds}
        muscleGroup={MUSCLE_GROUPS.find((group) => group === params.group)}
        onSelect={open}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.background,
    padding: 16,
    paddingBottom: 0,
  },
});
