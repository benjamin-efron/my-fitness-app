import { useState } from 'react';
import { Stack, useLocalSearchParams } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { ProgramDays } from '@/components/ProgramDays';
import { ProgramExercises } from '@/components/ProgramExercises';
import { ProgramGroups } from '@/components/ProgramGroups';
import { UndoBar } from '@/components/UndoBar';
import { colors, typography } from '@/constants/theme';
import { loadExercises } from '@/data/exercises';
import { useProgram } from '@/hooks/useProgram';

const TABS = [
  { key: 'groups', title: 'Muscle groups' },
  { key: 'exercises', title: 'Exercises' },
  { key: 'days', title: 'Days' },
] as const;

type TabKey = (typeof TABS)[number]['key'];

/**
 * `/program`: the whole program on one page, with a tab each for its muscle
 * groups, its exercises and its days. It opens on the muscle groups, or on
 * the days with `?tab=days`, for links that send the user to split the week.
 */
export default function ProgramScreen() {
  const params = useLocalSearchParams<{ tab?: string }>();
  const [tab, setTab] = useState<TabKey>(params.tab === 'days' ? 'days' : 'groups');
  // Kept here so it's still chosen after a look at another tab.
  const [selectedDay, setSelectedDay] = useState(0);
  const [exercises] = useState(() => loadExercises());
  const { program, change, removal, undo } = useProgram();

  return (
    <View style={styles.screen}>
      <Stack.Screen options={{ title: 'Program' }} />
      <View style={styles.tabs}>
        {TABS.map(({ key, title }) => {
          const selected = key === tab;
          return (
            <Pressable
              key={key}
              onPress={() => setTab(key)}
              accessibilityRole="button"
              accessibilityState={{ selected }}
              style={[styles.tab, selected && styles.tabSelected]}
            >
              <Text style={[styles.tabText, selected && styles.tabTextSelected]}>{title}</Text>
            </Pressable>
          );
        })}
      </View>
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
  tabs: {
    flexDirection: 'row',
    margin: 16,
    marginBottom: 0,
    padding: 3,
    borderRadius: 10,
    backgroundColor: colors.filterChip.background,
  },
  tab: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 9,
    borderRadius: 8,
  },
  tabSelected: {
    backgroundColor: colors.cardBackground,
  },
  tabText: {
    ...typography.label,
    color: colors.textMuted,
    fontWeight: '600',
  },
  tabTextSelected: {
    color: colors.text,
  },
  body: {
    flex: 1,
  },
});
