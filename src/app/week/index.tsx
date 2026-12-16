import { useCallback, useMemo, useRef, useState } from 'react';
import { router, Stack, useFocusEffect } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { colors, typography } from '@/constants/theme';
import { currentTime } from '@/data/clock';
import { displayName } from '@/data/displayNames';
import { loadExercises } from '@/data/exercises';
import type { Exercise } from '@/data/exercises';
import {
  bigWeekExtraSets,
  combineSets,
  lightWeekSets,
  loggedThisWeek,
  mostSessions,
  placeExtraSets,
  placeInSessions,
  pushOptions,
  remainingSets,
  savedWeekLine,
  usableProgram,
  usualWeek,
  withExtraSets,
} from '@/data/flexibleWeek';
import type { PushOption, WeekAdjustment, WeekKind } from '@/data/flexibleWeek';
import { getProgram } from '@/data/programStorage';
import type { Program, ProgramDay } from '@/data/programStorage';
import { clearWeek, getWeek, saveWeek } from '@/data/weekStorage';
import type { WeekChoice } from '@/data/weekStorage';
import { countSets } from '@/data/workout';
import type { FinishedWorkout } from '@/data/workout';
import { getFinishedWorkouts } from '@/data/workoutStorage';
import { computeExerciseDelta, computeMuscleGroupTiers, MUSCLE_GROUPS, TappableTierSummary } from '@/muscleGroupTiers';
import type { MuscleGroup, ProposedDelta, WeeklySets } from '@/muscleGroupTiers';

const TITLE = 'This week';
const NOTHING_TEXT = 'Nothing this week works this.';

const CHOICES: { kind: WeekKind; title: string; text: string }[] = [
  { kind: 'light', title: 'Light week', text: 'Fewer sessions, every muscle group kept at its tier.' },
  { kind: 'big', title: 'Big week', text: 'Extra sets to push muscle groups up a tier.' },
];

type Loaded = {
  program: Program | null;
  workouts: FinishedWorkout[];
  week: WeekAdjustment | null;
  now: Date;
};

/** The stored program, or `null` when there is none or it can't be read, so broken saved data can't crash this screen. */
async function readProgram(): Promise<Program | null> {
  try {
    return await getProgram();
  } catch {
    return null;
  }
}

/** The finished workouts, or none when they can't be read. */
async function readFinished(): Promise<FinishedWorkout[]> {
  try {
    return await getFinishedWorkouts();
  } catch {
    return [];
  }
}

function isMuscleGroup(value: string): value is MuscleGroup {
  return (MUSCLE_GROUPS as readonly string[]).includes(value);
}

function total(pool: WeeklySets[]): number {
  return pool.reduce((sum, entry) => sum + entry.weeklySets, 0);
}

function countOf(count: number, noun: string): string {
  return `${count} ${noun}${count === 1 ? '' : 's'}`;
}

function leave() {
  if (router.canGoBack()) {
    router.back();
  } else {
    router.replace('/');
  }
}

/** Days as cards like the workout tracker's day picker. `extraFor` marks a big week's extra sets. */
function DayCards({
  days,
  names,
  extraFor,
}: {
  days: ProgramDay[];
  names: Map<string, string>;
  extraFor?: (dayIndex: number, exerciseId: string) => number;
}) {
  return (
    <>
      {days.map((day, index) => {
        const number = index + 1;
        const sets = day.exercises.reduce((sum, entry) => sum + entry.sets, 0);
        const empty = day.exercises.length === 0;
        return (
          <View key={index} style={[styles.card, empty && styles.cardEmpty]} testID={`week-day-${number}`}>
            <View style={styles.cardHeader}>
              <Text style={styles.cardTitle}>{`Day ${number}`}</Text>
              {!empty && (
                <Text style={styles.muted} testID={`week-day-total-${number}`}>
                  {countSets(sets)}
                </Text>
              )}
            </View>
            {empty ? (
              <Text style={styles.muted}>Nothing on this day.</Text>
            ) : (
              day.exercises.map((entry) => {
                const extra = extraFor?.(index, entry.exerciseId) ?? 0;
                return (
                  <Text key={entry.exerciseId} style={styles.body}>
                    {`${names.get(entry.exerciseId) ?? entry.exerciseId} · ${countSets(entry.sets)}${extra > 0 ? ` · +${extra}` : ''}`}
                  </Text>
                );
              })
            )}
          </View>
        );
      })}
    </>
  );
}

/**
 * `/week` — a light or big week for the current week only, worked out from
 * the program without changing it. A light week keeps every muscle group at
 * its planned tier with the fewest sets, in fewer sessions; a big week adds
 * sets to push ticked groups up a tier, on days that already have the
 * exercise. Each previews its days and tier bars, and is saved only by its
 * "Use this" button. A saved week counts only in the week it was made for,
 * and "Back to my usual plan" clears it sooner. See
 * `openspec/specs/flexible-weeks/spec.md`.
 */
export default function WeekScreen() {
  const [exercises] = useState<Exercise[]>(() => loadExercises());
  const [data, setData] = useState<Loaded | null>(null);
  const [choice, setChoice] = useState<WeekKind | null>(null);
  // `null` means the default: as many sessions as allowed.
  const [sessions, setSessions] = useState<number | null>(null);
  const [ticked, setTicked] = useState<ReadonlySet<MuscleGroup>>(() => new Set());
  const [saving, setSaving] = useState(false);
  // Set before the first await of a save or a clear, so a second tap that
  // lands before the screen re-renders with `saving` does nothing.
  const inFlight = useRef(false);
  // The saved week picks the starting choice once, on the first read; later
  // reads (coming back from the Day Plan) keep what the user has chosen since.
  const started = useRef(false);

  // Read again whenever the screen comes back into view: "Plan days" and
  // "Program Builder" push screens on top of this one.
  useFocusEffect(
    useCallback(() => {
      let cancelled = false;

      async function load() {
        const now = currentTime();
        const [program, workouts, week] = await Promise.all([readProgram(), readFinished(), getWeek(now)]);
        if (cancelled) {
          return;
        }
        setData({ program, workouts, week, now });
        if (!started.current) {
          started.current = true;
          if (week) {
            setChoice(week.kind);
            setSessions(week.sessions ?? null);
            setTicked(new Set((week.pushedGroups ?? []).filter(isMuscleGroup)));
          }
        }
      }

      load();

      return () => {
        cancelled = true;
      };
    }, [])
  );

  const exercisesById = useMemo(() => new Map(exercises.map((exercise) => [exercise.id, exercise])), [exercises]);
  const names = useMemo(() => new Map(exercises.map((exercise) => [exercise.id, exercise.name])), [exercises]);
  const usable = useMemo(
    () => (data?.program ? usableProgram(data.program, exercisesById) : null),
    [data, exercisesById]
  );
  const logged = useMemo(() => (data ? loggedThisWeek(data.workouts, data.now) : []), [data]);
  // What the days place: both weeks start from this, not the weekly targets.
  const usual = useMemo(() => (usable ? usualWeek(usable.targets, usable.days) : []), [usable]);

  const light = useMemo(() => {
    if (!usable || choice !== 'light') {
      return null;
    }
    const trimmed = lightWeekSets(usual, logged, exercises);
    const most = mostSessions(trimmed, usable.days);
    const count = Math.min(most, Math.max(1, sessions ?? most));
    const days = placeInSessions(trimmed, usable.days, count);
    const pool = combineSets([...logged, ...trimmed]).filter((entry) => entry.weeklySets > 0);
    return {
      most,
      count,
      days,
      sets: total(trimmed),
      before: total(remainingSets(usual, logged)),
      pool,
      tiers: computeMuscleGroupTiers(pool, exercises),
    };
  }, [usable, usual, choice, sessions, logged, exercises]);

  const big = useMemo(() => {
    if (!usable || choice !== 'big') {
      return null;
    }
    const options = pushOptions(usual, usable.days, exercises);
    const groups = options
      .filter((option) => option.status === 'pushable' && ticked.has(option.muscleGroup))
      .map((option) => option.muscleGroup);
    const extras = bigWeekExtraSets(usual, usable.days, groups, exercises);
    const days = placeExtraSets(usable.days, extras);
    const pool = withExtraSets(usual, extras);
    const reached = new Map(computeMuscleGroupTiers(pool, exercises).map((tier) => [tier.muscleGroup, tier.currentTier]));
    const deltas: Partial<Record<MuscleGroup, ProposedDelta>> = {};
    for (const { exerciseId, weeklySets } of extras) {
      const exercise = exercisesById.get(exerciseId);
      if (!exercise) {
        continue;
      }
      const added = computeExerciseDelta(exercise, weeklySets);
      for (const group of MUSCLE_GROUPS) {
        const delta = added[group];
        if (!delta) {
          continue;
        }
        const existing = deltas[group] ?? { direct: 0, indirect: 0 };
        deltas[group] = { direct: existing.direct + delta.direct, indirect: existing.indirect + delta.indirect };
      }
    }
    return {
      options,
      groups,
      days,
      extraSets: total(extras),
      pool,
      reached,
      deltas,
      tiers: computeMuscleGroupTiers(usual, exercises),
    };
  }, [usable, usual, choice, ticked, exercises, exercisesById]);

  const header = <Stack.Screen options={{ title: TITLE }} />;

  if (!data) {
    return (
      <View style={styles.screen}>
        {header}
      </View>
    );
  }

  if (!usable || usable.targets.length === 0) {
    return (
      <View style={[styles.screen, styles.content]}>
        {header}
        <Text style={styles.body}>No program yet — build one to plan this week.</Text>
        <Pressable
          onPress={() => router.push('/program')}
          accessibilityRole="button"
          accessibilityLabel="Program Builder"
          style={styles.primaryButton}
        >
          <Text style={styles.primaryButtonText}>Program Builder</Text>
        </Pressable>
      </View>
    );
  }

  if (!usable.days.some((day) => day.exercises.length > 0)) {
    return (
      <View style={[styles.screen, styles.content]}>
        {header}
        <Text style={styles.body}>{"Your program isn't split into days yet. Split it into days to plan this week."}</Text>
        <Pressable
          onPress={() => router.push('/program/days')}
          accessibilityRole="button"
          accessibilityLabel="Plan days"
          style={styles.primaryButton}
        >
          <Text style={styles.primaryButtonText}>Plan days</Text>
        </Pressable>
      </View>
    );
  }

  async function saveThisWeek(week: WeekChoice) {
    if (inFlight.current) {
      return;
    }
    inFlight.current = true;
    setSaving(true);
    try {
      await saveWeek(week, currentTime());
    } catch {
      // Nothing was saved, so the screen stays open and it can be tried again.
      inFlight.current = false;
      setSaving(false);
      return;
    }
    // Stays in flight: the screen is going away, so nothing more is saved from it.
    leave();
  }

  async function backToUsual() {
    if (inFlight.current) {
      return;
    }
    inFlight.current = true;
    setSaving(true);
    try {
      await clearWeek();
      setData((previous) => (previous ? { ...previous, week: null } : previous));
      setChoice(null);
      setSessions(null);
      setTicked(new Set());
    } finally {
      inFlight.current = false;
      setSaving(false);
    }
  }

  function toggle(option: PushOption) {
    if (option.status !== 'pushable') {
      return;
    }
    setTicked((previous) => {
      const next = new Set(previous);
      if (next.has(option.muscleGroup)) {
        next.delete(option.muscleGroup);
      } else {
        next.add(option.muscleGroup);
      }
      return next;
    });
  }

  function rowText(option: PushOption, checked: boolean): string {
    if (option.status === 'top') {
      return 'Already at the top tier.';
    }
    if (option.status === 'no-exercise') {
      return 'No exercise in your program works this directly.';
    }
    if (!checked) {
      return option.tier === 0 ? 'No tier yet' : `Tier ${option.tier} now`;
    }
    const reached = big?.reached.get(option.muscleGroup) ?? option.tier;
    return option.tier === 0 ? `No tier yet → tier ${reached}` : `Tier ${option.tier} → ${reached}`;
  }

  const loggedSets = total(logged);

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      {header}
      <Text style={styles.body}>Change this week only. Your program stays as it is, and next week goes back to it.</Text>

      {data.week && (
        <View style={styles.card}>
          <Text style={styles.body}>{savedWeekLine(data.week)}</Text>
          <Pressable
            onPress={backToUsual}
            disabled={saving}
            accessibilityRole="button"
            accessibilityLabel="Back to my usual plan"
            style={styles.secondaryButton}
          >
            <Text style={styles.secondaryButtonText}>Back to my usual plan</Text>
          </Pressable>
        </View>
      )}

      <View style={styles.choices}>
        {CHOICES.map((option) => {
          const selected = choice === option.kind;
          return (
            <Pressable
              key={option.kind}
              onPress={() => setChoice(option.kind)}
              accessibilityRole="button"
              accessibilityLabel={option.title}
              accessibilityState={{ selected }}
              style={[styles.choice, selected && styles.choiceSelected]}
            >
              <Text style={[styles.cardTitle, selected && styles.selectedText]}>{option.title}</Text>
              <Text style={[styles.label, selected && styles.selectedText]}>{option.text}</Text>
            </Pressable>
          );
        })}
      </View>

      {light && (
        <>
          <Text style={styles.body}>Keeps every muscle group at its planned tier with the fewest sets.</Text>
          {loggedSets > 0 && <Text style={styles.muted}>{`Counts the ${countSets(loggedSets)} logged since Monday.`}</Text>}
          {light.sets === 0 ? (
            <Text style={styles.body}>
              {"Nothing left this week: what you've logged already keeps every muscle group at its planned tier."}
            </Text>
          ) : (
            <>
              <View style={[styles.card, styles.stepper]}>
                <Text style={styles.cardTitle}>Sessions</Text>
                <View style={styles.stepperControls}>
                  <Pressable
                    onPress={() => setSessions(light.count - 1)}
                    disabled={light.count <= 1}
                    accessibilityRole="button"
                    accessibilityLabel="Fewer sessions"
                    style={[styles.stepButton, light.count <= 1 && styles.stepButtonDisabled]}
                  >
                    <Text style={styles.stepButtonText}>−</Text>
                  </Pressable>
                  <Text style={styles.stepValue} testID="light-sessions">
                    {light.count}
                  </Text>
                  <Pressable
                    onPress={() => setSessions(light.count + 1)}
                    disabled={light.count >= light.most}
                    accessibilityRole="button"
                    accessibilityLabel="More sessions"
                    style={[styles.stepButton, light.count >= light.most && styles.stepButtonDisabled]}
                  >
                    <Text style={styles.stepButtonText}>+</Text>
                  </Pressable>
                </View>
              </View>
              <Text style={styles.summary}>
                {`${countSets(light.sets)} in ${countOf(light.days.length, 'session')}${
                  light.sets < light.before ? `, down from ${light.before}.` : '. No set can go without dropping a tier.'
                }`}
              </Text>
              <DayCards days={light.days} names={names} />
              <TappableTierSummary
                tiers={light.tiers}
                pool={light.pool}
                exercises={exercises}
                accessibilityLabel="Show muscle groups for the light week"
                drillInTitle="Light week"
                nothingText={NOTHING_TEXT}
              />
              <Pressable
                onPress={() => saveThisWeek({ kind: 'light', days: light.days, sessions: light.days.length })}
                disabled={saving}
                accessibilityRole="button"
                accessibilityLabel="Use this light week"
                style={styles.primaryButton}
              >
                <Text style={styles.primaryButtonText}>Use this light week</Text>
              </Pressable>
            </>
          )}
        </>
      )}

      {big && usable && (
        <>
          <Text style={styles.body}>
            Tick the muscle groups to push up a tier. Extra sets go on days that already have the exercise.
          </Text>
          <View style={styles.list}>
            {big.options.map((option, index) => {
              const checked = option.status === 'pushable' && ticked.has(option.muscleGroup);
              const disabled = option.status !== 'pushable';
              const name = displayName(option.muscleGroup);
              return (
                <Pressable
                  key={option.muscleGroup}
                  onPress={() => toggle(option)}
                  disabled={disabled}
                  accessibilityRole="checkbox"
                  accessibilityLabel={name}
                  aria-checked={checked}
                  aria-disabled={disabled}
                  testID={`push-row-${option.muscleGroup}`}
                  style={[styles.row, index > 0 && styles.rowDivider]}
                >
                  <View style={styles.rowText}>
                    <Text style={[styles.rowName, disabled && styles.mutedName]}>{name}</Text>
                    <Text style={styles.muted}>{rowText(option, checked)}</Text>
                  </View>
                  <View style={[styles.box, checked && styles.boxChecked, disabled && styles.boxDisabled]}>
                    {checked && <Text style={styles.tick}>✓</Text>}
                  </View>
                </Pressable>
              );
            })}
          </View>
          {big.groups.length === 0 ? (
            <Text style={styles.muted}>Tick a muscle group to see the extra sets.</Text>
          ) : (
            <>
              <Text style={styles.summary}>{`${countOf(big.extraSets, 'extra set')} this week.`}</Text>
              <DayCards
                days={big.days}
                names={names}
                extraFor={(dayIndex, exerciseId) => {
                  const before = usable.days[dayIndex]?.exercises.find((entry) => entry.exerciseId === exerciseId)?.sets ?? 0;
                  const after = big.days[dayIndex]?.exercises.find((entry) => entry.exerciseId === exerciseId)?.sets ?? 0;
                  return after - before;
                }}
              />
              <TappableTierSummary
                tiers={big.tiers}
                proposedDeltas={big.deltas}
                pool={big.pool}
                exercises={exercises}
                accessibilityLabel="Show muscle groups for the big week"
                drillInTitle="Big week"
                nothingText={NOTHING_TEXT}
              />
              <Pressable
                onPress={() => saveThisWeek({ kind: 'big', days: big.days, pushedGroups: big.groups })}
                disabled={saving}
                accessibilityRole="button"
                accessibilityLabel="Use this big week"
                style={styles.primaryButton}
              >
                <Text style={styles.primaryButtonText}>Use this big week</Text>
              </Pressable>
            </>
          )}
        </>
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
  body: {
    ...typography.label,
    color: colors.text,
  },
  label: {
    ...typography.label,
    color: colors.textMuted,
  },
  muted: {
    ...typography.label,
    color: colors.textMuted,
  },
  summary: {
    ...typography.label,
    color: colors.text,
    fontWeight: '600',
  },
  choices: {
    flexDirection: 'row',
    gap: 10,
  },
  choice: {
    flex: 1,
    backgroundColor: colors.cardBackground,
    borderRadius: 12,
    padding: 14,
    gap: 4,
  },
  choiceSelected: {
    backgroundColor: colors.filterChip.backgroundSelected,
  },
  selectedText: {
    color: colors.filterChip.textSelected,
  },
  card: {
    backgroundColor: colors.cardBackground,
    borderRadius: 12,
    padding: 16,
    gap: 6,
  },
  cardEmpty: {
    opacity: 0.5,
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
  },
  stepper: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  stepperControls: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  stepButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.filterChip.background,
  },
  stepButtonDisabled: {
    opacity: 0.4,
  },
  stepButtonText: {
    fontSize: 20,
    fontWeight: '600',
    color: colors.text,
  },
  stepValue: {
    ...typography.cardTitle,
    color: colors.text,
    minWidth: 20,
    textAlign: 'center',
  },
  list: {
    backgroundColor: colors.cardBackground,
    borderRadius: 12,
    paddingHorizontal: 16,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 12,
    gap: 12,
  },
  rowDivider: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.filterChip.background,
  },
  rowText: {
    flex: 1,
    gap: 2,
  },
  rowName: {
    fontSize: 16,
    color: colors.text,
  },
  mutedName: {
    color: colors.textMuted,
  },
  box: {
    width: 26,
    height: 26,
    borderRadius: 6,
    borderWidth: 2,
    borderColor: colors.filterChip.background,
    alignItems: 'center',
    justifyContent: 'center',
  },
  boxChecked: {
    backgroundColor: colors.filterChip.backgroundSelected,
    borderColor: colors.filterChip.backgroundSelected,
  },
  boxDisabled: {
    opacity: 0.4,
  },
  tick: {
    ...typography.badge,
    color: colors.filterChip.textSelected,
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
  secondaryButton: {
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.filterChip.background,
    borderRadius: 10,
    paddingVertical: 12,
  },
  secondaryButtonText: {
    ...typography.label,
    color: colors.text,
    fontWeight: '600',
  },
});
