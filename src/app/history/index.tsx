import { useCallback, useMemo, useState } from 'react';
import { router, Stack, useFocusEffect } from 'expo-router';
import { AppState, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { FinishedWorkoutExercises } from '@/components/FinishedWorkoutExercises';
import { colors, typography } from '@/constants/theme';
import { currentTime } from '@/data/clock';
import {
  countWorkouts,
  DAY_LETTERS,
  dayLabel,
  dayTitle,
  dayToShow,
  latestDay,
  loggedSets,
  monthRange,
  monthTitle,
  monthWeeks,
  startOfMonth,
  weekLabel,
  workoutsInWeek,
  workoutsOnDay,
} from '@/data/history';
import type { HistoryDay, HistoryWeek } from '@/data/history';
import { countSets } from '@/data/workout';
import type { FinishedWorkout } from '@/data/workout';
import { getFinishedWorkouts } from '@/data/workoutStorage';

/** The finished workouts, or none when they can't be read, so broken saved data can't crash this screen. */
async function readFinished(): Promise<FinishedWorkout[]> {
  try {
    return await getFinishedWorkouts();
  } catch {
    return [];
  }
}

function DayCell({ day, now, selected, onPress }: { day: HistoryDay; now: Date; selected: boolean; onPress: () => void }) {
  const workedOut = day.workouts.length > 0;
  const label = dayLabel(day, now);
  const cellStyle = [styles.cell, !day.inMonth && styles.outsideMonth];
  const circle = (
    <View style={[styles.day, workedOut && styles.dayWorkedOut, day.isToday && styles.today, selected && styles.daySelected]}>
      <Text style={workedOut ? styles.dateWorkedOut : styles.date}>{day.date.getDate()}</Text>
    </View>
  );
  // Not a disabled button, which VoiceOver would read out as one on every day off.
  if (!workedOut) {
    return (
      <View accessible accessibilityLabel={label} style={cellStyle}>
        {circle}
      </View>
    );
  }
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected }}
      style={cellStyle}
    >
      {circle}
    </Pressable>
  );
}

function WeekRow({
  week,
  now,
  selected,
  onSelect,
}: {
  week: HistoryWeek;
  now: Date;
  selected: Date | null;
  onSelect: (date: Date) => void;
}) {
  return (
    <View style={styles.row}>
      {week.days.map((day) => (
        <DayCell
          key={day.date.getTime()}
          day={day}
          now={now}
          selected={day.date.getTime() === selected?.getTime()}
          onPress={() => onSelect(day.date)}
        />
      ))}
      {week.started || week.workouts > 0 ? (
        <View style={styles.total} accessible accessibilityLabel={weekLabel(week, now)}>
          <Text style={week.workouts > 0 ? styles.totalWorkouts : styles.totalNone}>{week.workouts}</Text>
          {week.workouts > 0 && <Text style={styles.totalSets}>{countSets(week.sets)}</Text>}
        </View>
      ) : (
        <View style={styles.total} />
      )}
    </View>
  );
}

function MonthArrow({ name, arrow, disabled, onPress }: { name: string; arrow: string; disabled: boolean; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={name}
      accessibilityState={{ disabled }}
      style={[styles.arrow, disabled && styles.arrowDisabled]}
    >
      <Text style={styles.arrowText}>{arrow}</Text>
    </Pressable>
  );
}

/**
 * `/history` — how often workouts happen, and what was done in them. This
 * week's number of workouts is at the top. Under it is a calendar, a month
 * at a time, with the days worked out marked and each week's workouts and
 * sets beside it. Under that are the workouts of one day: the month's latest
 * until another marked day is tapped.
 *
 * Only reads: it never writes saved data. It reads again whenever it comes
 * into view, so a workout finished since shows up, and starts from this
 * month each time. Coming back to the app does the same on a new day, and
 * otherwise keeps the user's place.
 */
export default function HistoryScreen() {
  const [workouts, setWorkouts] = useState<FinishedWorkout[] | null>(null);
  const [now, setNow] = useState<Date>(() => currentTime());
  const [month, setMonth] = useState<Date>(() => startOfMonth(now));
  // The day tapped in the month showing, or `null` for the one it starts with.
  const [tapped, setTapped] = useState<Date | null>(null);

  useFocusEffect(
    useCallback(() => {
      let cancelled = false;
      let loadedOn = '';

      async function load() {
        const stored = await readFinished();
        if (cancelled) {
          return;
        }
        const time = currentTime();
        setNow(time);
        setWorkouts(stored);
        if (loadedOn !== time.toDateString()) {
          loadedOn = time.toDateString();
          setMonth(startOfMonth(time));
          setTapped(null);
        }
      }

      load();
      // History left open on Sunday should say this week has no workouts yet by Monday.
      const subscription = AppState.addEventListener('change', (state) => {
        if (state === 'active') {
          load();
        }
      });

      return () => {
        cancelled = true;
        subscription.remove();
      };
    }, [])
  );

  const range = useMemo(() => monthRange(workouts ?? [], now), [workouts, now]);
  const weeks = useMemo(() => monthWeeks(workouts ?? [], month, now), [workouts, month, now]);

  function changeMonth(by: number) {
    setMonth(startOfMonth(month, by));
    setTapped(null);
  }

  if (!workouts) {
    return (
      <View style={styles.screen}>
        <Stack.Screen options={{ title: 'History' }} />
      </View>
    );
  }

  if (!range) {
    return (
      <View style={[styles.screen, styles.content]}>
        <Stack.Screen options={{ title: 'History' }} />
        <Text style={styles.body}>No workouts yet. Finished workouts show up here.</Text>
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

  // This month always has a workout to show: early in it, that can be one from before its first week.
  const isThisMonth = month.getTime() === startOfMonth(now).getTime();
  const selected = tapped ?? dayToShow(weeks) ?? (isThisMonth ? latestDay(workouts) : null);

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <Stack.Screen options={{ title: 'History' }} />
      <Text style={styles.thisWeek}>{`${countWorkouts(workoutsInWeek(workouts, now).length)} this week`}</Text>

      <View style={styles.calendar}>
        <View style={styles.monthRow}>
          <MonthArrow name="Previous month" arrow="‹" disabled={month <= range.first} onPress={() => changeMonth(-1)} />
          <Text style={styles.title}>{monthTitle(month)}</Text>
          <MonthArrow name="Next month" arrow="›" disabled={month >= range.last} onPress={() => changeMonth(1)} />
        </View>
        <View style={styles.row} accessibilityElementsHidden>
          {DAY_LETTERS.map((letter, index) => (
            <Text key={index} style={[styles.cell, styles.columnTitle]}>
              {letter}
            </Text>
          ))}
          <Text style={[styles.total, styles.columnTitle]}>Workouts</Text>
        </View>
        {weeks.map((week) => (
          <WeekRow key={week.start.getTime()} week={week} now={now} selected={selected} onSelect={setTapped} />
        ))}
      </View>

      {selected ? (
        <>
          <Text style={styles.title}>{dayTitle(selected, now)}</Text>
          {workoutsOnDay(workouts, selected).map((workout, index) => (
            <View key={index} style={styles.workout}>
              <Text style={styles.muted}>{`Day ${workout.dayNumber} · ${countSets(loggedSets(workout))}`}</Text>
              <FinishedWorkoutExercises exercises={workout.exercises} />
            </View>
          ))}
        </>
      ) : (
        <Text style={styles.muted}>{`No workouts in ${monthTitle(month)}.`}</Text>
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
  thisWeek: {
    fontSize: 24,
    fontWeight: '700',
    color: colors.text,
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
  },
  calendar: {
    backgroundColor: colors.cardBackground,
    borderRadius: 12,
    paddingHorizontal: 8,
    paddingBottom: 8,
  },
  monthRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  arrow: {
    width: 48,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  arrowDisabled: {
    opacity: 0.25,
  },
  arrowText: {
    fontSize: 28,
    color: colors.text,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  columnTitle: {
    ...typography.label,
    fontSize: 12,
    color: colors.textMuted,
    textAlign: 'center',
  },
  cell: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 4,
  },
  outsideMonth: {
    opacity: 0.4,
  },
  day: {
    width: 36,
    height: 36,
    borderRadius: 18,
    borderWidth: 2,
    borderColor: 'transparent',
    alignItems: 'center',
    justifyContent: 'center',
  },
  dayWorkedOut: {
    backgroundColor: colors.filterChip.backgroundSelected,
    borderColor: colors.filterChip.backgroundSelected,
  },
  today: {
    borderColor: colors.selected,
  },
  daySelected: {
    backgroundColor: colors.selected,
    borderColor: colors.selected,
  },
  date: {
    ...typography.label,
    color: colors.textMuted,
  },
  dateWorkedOut: {
    ...typography.label,
    color: colors.filterChip.textSelected,
    fontWeight: '600',
  },
  total: {
    width: 60,
    alignItems: 'center',
  },
  totalWorkouts: {
    ...typography.label,
    color: colors.text,
    fontWeight: '600',
  },
  totalNone: {
    ...typography.label,
    color: colors.textMuted,
  },
  totalSets: {
    fontSize: 11,
    color: colors.textMuted,
  },
  workout: {
    gap: 8,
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
