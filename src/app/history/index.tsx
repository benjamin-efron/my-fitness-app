import { useCallback, useMemo, useState } from 'react';
import { router, useFocusEffect } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { colors, typography } from '@/constants/theme';
import { currentTime } from '@/data/clock';
import { loadExercises } from '@/data/exercises';
import type { Exercise } from '@/data/exercises';
import {
  buildHistory,
  DAY_LETTERS,
  dayLabel,
  formatDate,
  gapDates,
  gapTitle,
  historySummary,
  weekKey,
  weekSummary,
  weekTitle,
} from '@/data/history';
import type { HistoryGap, HistoryWeek } from '@/data/history';
import type { FinishedWorkout } from '@/data/workout';
import { getFinishedWorkouts } from '@/data/workoutStorage';
import { computeMuscleGroupTiers, TappableTierSummary } from '@/muscleGroupTiers';

/** The finished workouts, or none when they can't be read, so broken saved data can't crash this screen. */
async function readFinished(): Promise<FinishedWorkout[]> {
  try {
    return await getFinishedWorkouts();
  } catch {
    return [];
  }
}

function WeekCard({ week, now, exercises }: { week: HistoryWeek; now: Date; exercises: Exercise[] }) {
  const tiers = useMemo(() => computeMuscleGroupTiers(week.exerciseSets, exercises), [week, exercises]);
  const title = weekTitle(week.start, now);

  return (
    <View style={styles.card} testID={`history-week-${weekKey(week.start)}`}>
      <View style={styles.cardHeader}>
        <Text style={styles.title}>{title}</Text>
        <Text style={styles.muted}>{weekSummary(week)}</Text>
      </View>
      <View style={styles.days}>
        {week.daysWorkedOut.map((workedOut, index) => (
          <View
            key={index}
            accessible
            accessibilityLabel={dayLabel(week.start, index, workedOut, now)}
            style={[styles.day, workedOut && styles.dayWorkedOut]}
          >
            <Text style={workedOut ? styles.dayLetterWorkedOut : styles.dayLetter}>{DAY_LETTERS[index]}</Text>
          </View>
        ))}
      </View>
      <TappableTierSummary
        tiers={tiers}
        pool={week.exerciseSets}
        exercises={exercises}
        accessibilityLabel={`Show muscle groups for the week of ${formatDate(week.start, now)}`}
        drillInTitle={title}
        nothingText="Nothing you logged this week works this."
      />
    </View>
  );
}

function GapLine({ gap, now }: { gap: HistoryGap; now: Date }) {
  return (
    <View style={styles.gap} testID={`history-gap-${weekKey(gap.start)}`}>
      <Text style={styles.gapTitle}>{gapTitle(gap)}</Text>
      <Text style={styles.muted}>{gapDates(gap, now)}</Text>
    </View>
  );
}

/**
 * `/history` — how often workouts happen and how much each week holds. It
 * lists weeks, Monday to Sunday in local time, newest first, from the first
 * finished workout through this week. A week with workouts is a card with its
 * workouts and sets, a marker for each day showing which were worked out, and
 * the muscle group tier bars for the sets actually logged, which open the
 * drill-in for that week. Empty weeks in a row collapse into one line.
 *
 * Only reads: it never writes saved data. It reads again whenever it comes
 * into view, so a workout finished since shows up.
 */
export default function HistoryScreen() {
  const [exercises] = useState<Exercise[]>(() => loadExercises());
  const [workouts, setWorkouts] = useState<FinishedWorkout[] | null>(null);
  const [now, setNow] = useState<Date>(() => currentTime());

  useFocusEffect(
    useCallback(() => {
      let cancelled = false;

      async function load() {
        const stored = await readFinished();
        if (cancelled) {
          return;
        }
        setNow(currentTime());
        setWorkouts(stored);
      }

      load();

      return () => {
        cancelled = true;
      };
    }, [])
  );

  const history = useMemo(() => (workouts ? buildHistory(workouts, now) : null), [workouts, now]);

  if (!history) {
    return <View style={styles.screen} />;
  }

  if (history.entries.length === 0) {
    return (
      <View style={[styles.screen, styles.content]}>
        <Text style={styles.body}>No workouts yet. Finished workouts show up here, week by week.</Text>
        <Pressable
          onPress={() => router.push('/workout')}
          accessibilityRole="button"
          accessibilityLabel="Start workout"
          style={styles.primaryButton}
        >
          <Text style={styles.primaryButtonText}>Start workout</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <Text style={styles.summary} testID="history-summary">
        {historySummary(history)}
      </Text>
      {history.entries.map((entry) =>
        entry.kind === 'week' ? (
          <WeekCard key={`week-${entry.start.getTime()}`} week={entry} now={now} exercises={exercises} />
        ) : (
          <GapLine key={`gap-${entry.start.getTime()}`} gap={entry} now={now} />
        )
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
    gap: 12,
  },
  summary: {
    ...typography.label,
    color: colors.textMuted,
    fontWeight: '600',
  },
  body: {
    ...typography.label,
    color: colors.text,
  },
  muted: {
    ...typography.label,
    color: colors.textMuted,
  },
  title: {
    ...typography.cardTitle,
    color: colors.text,
    flexShrink: 1,
  },
  card: {
    backgroundColor: colors.cardBackground,
    borderRadius: 12,
    padding: 16,
    gap: 12,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    gap: 8,
  },
  days: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  day: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.filterChip.background,
  },
  dayWorkedOut: {
    backgroundColor: colors.filterChip.backgroundSelected,
  },
  dayLetter: {
    ...typography.badge,
    color: colors.textMuted,
  },
  dayLetterWorkedOut: {
    ...typography.badge,
    color: colors.filterChip.textSelected,
  },
  gap: {
    paddingHorizontal: 16,
    paddingVertical: 4,
    gap: 2,
  },
  gapTitle: {
    ...typography.label,
    color: colors.text,
    fontWeight: '600',
  },
  primaryButton: {
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.text,
    borderRadius: 10,
    paddingVertical: 14,
  },
  primaryButtonText: {
    ...typography.label,
    color: colors.cardBackground,
    fontWeight: '600',
  },
});
