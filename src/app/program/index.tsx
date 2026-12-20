import { useState } from 'react';
import { Stack, useLocalSearchParams } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { ProgramDays } from '@/components/ProgramDays';
import { ProgramExercises } from '@/components/ProgramExercises';
import { ProgramGroups } from '@/components/ProgramGroups';
import { Tabs } from '@/components/Tabs';
import { UndoBar } from '@/components/UndoBar';
import { colors } from '@/constants/theme';
import { loadExercises } from '@/data/exercises';
import { useProgram } from '@/hooks/useProgram';

const TABS = [
  { key: 'exercises', title: 'Exercises' },
  { key: 'groups', title: 'Muscle groups' },
  { key: 'days', title: 'Days' },
] as const;

type TabKey = (typeof TABS)[number]['key'];

/**
 * `/program`: the whole program on one page, with a tab each for its
 * exercises, its muscle groups and its days. It opens on the exercises, or on
 * the days with `?tab=days`, for links that send the user to split the week.
 */
export default function ProgramScreen() {
  const params = useLocalSearchParams<{ tab?: string }>();
  const [tab, setTab] = useState<TabKey>(params.tab === 'days' ? 'days' : 'exercises');
  // Kept here so it's still chosen after a look at another tab.
  const [selectedDay, setSelectedDay] = useState(0);
  const [exercises] = useState(() => loadExercises());
  const { program, change, removal, undo } = useProgram();

  return (
    <View style={styles.screen}>
      <Stack.Screen options={{ title: 'Program' }} />
      <Tabs tabs={TABS} selected={tab} onSelect={setTab} />
      <View style={styles.body}>
        {program && tab === 'groups' && <ProgramGroups program={program} exercises={exercises} />}
        {program && tab === 'exercises' && <ProgramExercises program={program} exercises={exercises} />}
        {program && tab === 'days' && (
          <ProgramDays
            program={program}
            exercises={exercises}
            change={change}
            selected={selectedDay}
            onSelect={setSelectedDay}
          />
        )}
      </View>
      <UndoBar removal={removal} onUndo={undo} />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.background,
  },
  body: {
    flex: 1,
  },
});
