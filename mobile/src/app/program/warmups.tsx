import { Stack } from 'expo-router';
import { ScrollView, StyleSheet } from 'react-native';

import { WarmupSelector } from '@/components/WarmupSelector';
import { colors } from '@/constants/theme';
import { useProgram } from '@/hooks/useProgram';

/** `/program/warmups`: turn each warmup on or off. Each switch is saved straight away. */
export default function WarmupScreen() {
  const { program, change } = useProgram();

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <Stack.Screen options={{ title: 'Warmup' }} />
      {program && (
        <WarmupSelector
          selectedIds={program.warmupExerciseIds}
          onSelectionChange={(warmupExerciseIds) => change((current) => ({ ...current, warmupExerciseIds }))}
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
});
