import { useCallback, useMemo, useState } from 'react';
import { Link, router, useFocusEffect } from 'expo-router';
import { AppState, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { colors, typography } from '@/constants/theme';
import { currentTime } from '@/data/clock';
import { loadExercises } from '@/data/exercises';
import { weekLine } from '@/data/flexibleWeek';
import { getProgram } from '@/data/programStorage';
import { getWeek } from '@/data/weekStorage';
import { countSets } from '@/data/workout';
import { getCurrentWorkout, getFinishedWorkouts } from '@/data/workoutStorage';
import { whatsNext } from '@/data/whatsNext';
import type { WhatsNext } from '@/data/whatsNext';

/** Reads `load`, or `fallback` when what's saved can't be read, so broken saved data can't crash home. */
async function orElse<T>(load: () => Promise<T>, fallback: T): Promise<T> {
  try {
    return await load();
  } catch {
    return fallback;
  }
}

type Card = { title: string; lines: string[]; total?: string; href: '/workout' | '/program' | '/program/days' };

function cardFor(next: WhatsNext): Card {
  switch (next.kind) {
    case 'in-progress':
      return { title: `Day ${next.dayNumber} in progress`, lines: ['Pick up where you left off.'], href: '/workout' };
    case 'next':
      return {
        title: `Day ${next.dayNumber} is next`,
        lines: [
          ...(next.week ? [weekLine(next.week)] : []),
          ...next.exercises.map((exercise) => `${exercise.name} · ${countSets(exercise.sets)}`),
        ],
        total: countSets(next.totalSets),
        href: '/workout',
      };
    case 'week-done':
      return {
        title: "This week's days are done",
        lines: [...(next.week ? [weekLine(next.week)] : []), `Day ${next.nextWeekDayNumber} is next on Monday.`],
        href: '/workout',
      };
    case 'no-program':
      return { title: 'No program yet', lines: ['Build one in the Program Builder.'], href: '/program' };
    case 'not-split':
      return { title: "Your program isn't split into days yet", lines: ['Split it into days to start a workout.'], href: '/program/days' };
  }
}

/**
 * Home screen — entry point of the app. A card at the top says what's next
 * (see `whatsNext`) and opens the workout tracker, or wherever the program
 * needs fixing first. It's read again each time home comes back into view,
 * or the app comes back to the foreground, so finishing a workout or a new
 * week moves it on.
 *
 * Below it are links into the Workout Tracker, History, This week, Exercise
 * Calibration, Program Builder, My Gym and the debug tools.
 * "Start workout" comes first because it's the one used most; it also
 * resumes an unfinished workout, since `/workout` opens straight into one
 * when it's saved. History comes next, for checking how the week is going,
 * then This week, for making it a light or big one. My Gym comes next: it's
 * set up once and rarely changed. Debug tools come last, for clearing one
 * kind of saved data while trying the app.
 */
export default function Index() {
  const exercisesById = useMemo(() => new Map(loadExercises().map((exercise) => [exercise.id, exercise])), []);
  const [next, setNext] = useState<WhatsNext | null>(null);

  useFocusEffect(
    useCallback(() => {
      let cancelled = false;

      async function load() {
        const now = currentTime();
        const [program, week, current, finished] = await Promise.all([
          orElse(getProgram, null),
          orElse(() => getWeek(now), null),
          orElse(getCurrentWorkout, null),
          orElse(getFinishedWorkouts, []),
        ]);
        if (!cancelled) {
          setNext(whatsNext({ program, week, current, finished, exercisesById, now }));
        }
      }

      load();
      // Coming back to the app counts too: home left open on Sunday should move on by Monday.
      const subscription = AppState.addEventListener('change', (state) => {
        if (state === 'active') {
          load();
        }
      });

      return () => {
        cancelled = true;
        subscription.remove();
      };
    }, [exercisesById])
  );

  const card = next ? cardFor(next) : null;

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.container}>
      {card && (
        <Pressable
          onPress={() => router.push(card.href)}
          accessibilityRole="button"
          accessibilityLabel={[card.title, card.total, ...card.lines].filter(Boolean).join(', ')}
          style={styles.card}
          testID="whats-next"
        >
          <View style={styles.cardHeader}>
            <Text style={styles.cardTitle}>{card.title}</Text>
            {card.total && <Text style={styles.muted}>{card.total}</Text>}
          </View>
          {card.lines.map((line) => (
            <Text key={line} style={styles.body}>
              {line}
            </Text>
          ))}
        </Pressable>
      )}
      <View style={styles.links}>
        <Link href="/workout" style={styles.link}>
          Start workout
        </Link>
        <Link href="/history" style={styles.link}>
          History
        </Link>
        <Link href="/week" style={styles.link}>
          This week
        </Link>
        <Link href="/calibrate" style={styles.link}>
          Start Exercise Calibration
        </Link>
        <Link href="/program" style={styles.link}>
          Program Builder
        </Link>
        <Link href="/gym" style={styles.link}>
          My Gym
        </Link>
        <Link href="/debug" style={styles.link}>
          Debug tools
        </Link>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.background,
  },
  container: {
    flexGrow: 1,
    justifyContent: 'center',
    padding: 16,
    gap: 32,
  },
  card: {
    backgroundColor: colors.cardBackground,
    borderRadius: 12,
    padding: 16,
    gap: 6,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  cardTitle: {
    ...typography.cardTitle,
    color: colors.text,
    flexShrink: 1,
  },
  body: {
    ...typography.label,
    color: colors.text,
  },
  muted: {
    ...typography.label,
    color: colors.textMuted,
  },
  links: {
    alignItems: 'center',
    gap: 16,
  },
  link: {
    ...typography.cardTitle,
    color: colors.text,
  },
});
