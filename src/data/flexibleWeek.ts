import { placedSets } from './dayPlan';
import { displayName } from './displayNames';
import type { Exercise } from './exercises';
import { buildHistory, startOfWeek } from './history';
import type { Program, ProgramDay, ProgramDayExercise, ProgramExerciseTarget } from './programStorage';
import type { FinishedWorkout } from './workout';
import { computeMuscleGroupTiers, MUSCLE_GROUPS } from '@/muscleGroupTiers';
import type { MuscleGroup, Tier, WeeklySets } from '@/muscleGroupTiers';

/**
 * Flexible weeks: a light or big version of the program for the current
 * week only, worked out from the program without changing it. See
 * `openspec/specs/flexible-weeks/spec.md`.
 */

export type WeekKind = 'light' | 'big';

/** This week's light or big week, as saved under the `week` key. */
export type WeekAdjustment = {
  /** This week's Monday as a local calendar date, `YYYY-MM-DD` (see `weekStartOf`). */
  weekStart: string;
  kind: WeekKind;
  /** The days to pick from this week, in the shape of the program's days. */
  days: ProgramDay[];
  /** A light week's chosen number of sessions. */
  sessions?: number;
  /** A big week's ticked muscle groups, in `MUSCLE_GROUPS` order. */
  pushedGroups?: string[];
  updatedAt: string;
};

/** Hard upper bound on extra sets for one group, so a bad exercise entry can never loop forever. */
const MAX_EXTRA_SETS_PER_GROUP = 50;

function countOf(count: number, noun: string): string {
  return `${count} ${noun}${count === 1 ? '' : 's'}`;
}

function twoDigits(value: number): string {
  return String(value).padStart(2, '0');
}

/**
 * The Monday of the week `now` is in, as a local calendar date such as
 * `2026-12-07`. A date rather than an instant, so the same week matches
 * whatever time zone the phone is in when it's read.
 */
export function weekStartOf(now: Date): string {
  const monday = startOfWeek(now);
  return `${monday.getFullYear()}-${twoDigits(monday.getMonth() + 1)}-${twoDigits(monday.getDate())}`;
}

/** Whether `value` is a real calendar date written as `YYYY-MM-DD`. */
export function isWeekStart(value: unknown): value is string {
  if (typeof value !== 'string') {
    return false;
  }
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) {
    return false;
  }
  const [year, month, date] = [Number(match[1]), Number(match[2]), Number(match[3])];
  const parsed = new Date(year, month - 1, date);
  return parsed.getFullYear() === year && parsed.getMonth() === month - 1 && parsed.getDate() === date;
}

/** Whether a saved week's `weekStart` is the Monday of the week `now` is in. */
export function isWeekOf(weekStart: string, now: Date): boolean {
  return weekStart === weekStartOf(now);
}

/**
 * The program as this feature uses it: weekly targets whose exercise is in
 * the exercise database, and days holding only entries for those targets.
 * Days keep their positions, so an empty day stays where it was.
 */
export function usableProgram(
  program: Program,
  exercisesById: Map<string, Exercise>
): { targets: ProgramExerciseTarget[]; days: ProgramDay[] } {
  const targets = program.exercises.filter((target) => exercisesById.has(target.exerciseId));
  const ids = new Set(targets.map((target) => target.exerciseId));
  const days = program.days.map((day) => ({
    exercises: day.exercises.filter((entry) => ids.has(entry.exerciseId) && entry.sets > 0),
  }));
  return { targets, days };
}

/**
 * The usual week: the sets each weekly target has across the days, in
 * program order, leaving out targets on no day. Light and big weeks start
 * from this, since it's what the user actually does in a usual week.
 */
export function usualWeek(targets: ProgramExerciseTarget[], days: ProgramDay[]): WeeklySets[] {
  return targets.flatMap((target) => {
    const weeklySets = placedSets(days, target.exerciseId);
    return weeklySets > 0 ? [{ exerciseId: target.exerciseId, weeklySets }] : [];
  });
}

function isTrainingDay(day: ProgramDay): boolean {
  return day.exercises.length > 0;
}

/** The most sessions a light week can take: one fewer than the training days, and at least 1. */
export function maxSessions(days: ProgramDay[]): number {
  return Math.max(1, days.filter(isTrainingDay).length - 1);
}

/** Every set logged in workouts that started this week (Monday to Sunday, local time), per exercise, in the order first done. */
export function loggedThisWeek(workouts: FinishedWorkout[], now: Date): WeeklySets[] {
  const start = startOfWeek(now).getTime();
  const week = buildHistory(workouts, now).entries.find((entry) => entry.kind === 'week' && entry.start.getTime() === start);
  return week && week.kind === 'week' ? week.exerciseSets : [];
}

/** Adds up the sets of each exercise, in the order each first appears. */
export function combineSets(pool: WeeklySets[]): WeeklySets[] {
  const totals = new Map<string, number>();
  for (const { exerciseId, weeklySets } of pool) {
    totals.set(exerciseId, (totals.get(exerciseId) ?? 0) + weeklySets);
  }
  return [...totals].map(([exerciseId, weeklySets]) => ({ exerciseId, weeklySets }));
}

/** What's left of each exercise of the usual week this week: its sets minus those logged, never below 0, rounded up to a whole set. In the usual week's order. */
export function remainingSets(usual: WeeklySets[], logged: WeeklySets[]): WeeklySets[] {
  const loggedById = new Map(combineSets(logged).map((entry) => [entry.exerciseId, entry.weeklySets]));
  return usual.map((entry) => ({
    exerciseId: entry.exerciseId,
    weeklySets: Math.max(0, Math.ceil(entry.weeklySets - (loggedById.get(entry.exerciseId) ?? 0))),
  }));
}

/** Each muscle group's tier reached for a pool of weekly sets, 0 for none yet. */
function tiersOf(pool: WeeklySets[], exerciseDb: Exercise[]): Map<MuscleGroup, Tier> {
  return new Map(computeMuscleGroupTiers(pool, exerciseDb).map((tier) => [tier.muscleGroup, tier.currentTier]));
}

/** Only the exercises a pool mentions, so the tier math repeated below stays quick. */
function exercisesIn(pools: WeeklySets[][], exerciseDb: Exercise[]): Exercise[] {
  const ids = new Set(pools.flat().map((entry) => entry.exerciseId));
  return exerciseDb.filter((exercise) => ids.has(exercise.id));
}

/**
 * The light week: the fewest sets that keep every muscle group at the tier
 * the usual week (see `usualWeek`) puts it at, counting this week's logged
 * sets. Starts from what's left of each exercise of the usual week, then
 * takes one set at a time from the exercise with the most left (the later
 * one in program order on a tie), skipping any that would drop a group
 * below its planned tier, until no single set can go. Returns each
 * exercise's sets in the usual week's order, 0 for one with nothing left.
 */
export function lightWeekSets(usual: WeeklySets[], logged: WeeklySets[], exerciseDb: Exercise[]): WeeklySets[] {
  const db = exercisesIn([usual, logged], exerciseDb);
  const planned = tiersOf(usual, db);
  let remaining = remainingSets(usual, logged);

  const keepsEveryTier = (pool: WeeklySets[]) => {
    const tiers = tiersOf([...logged, ...pool], db);
    return MUSCLE_GROUPS.every((group) => (tiers.get(group) ?? 0) >= (planned.get(group) ?? 0));
  };

  for (;;) {
    const order = remaining
      .map((entry, index) => ({ entry, index }))
      .filter(({ entry }) => entry.weeklySets > 0)
      .sort((a, b) => b.entry.weeklySets - a.entry.weeklySets || b.index - a.index);

    let next: WeeklySets[] | null = null;
    for (const { index } of order) {
      const candidate = remaining.map((entry, position) =>
        position === index ? { ...entry, weeklySets: entry.weeklySets - 1 } : entry
      );
      if (keepsEveryTier(candidate)) {
        next = candidate;
        break;
      }
    }
    if (next === null) {
      return remaining;
    }
    remaining = next;
  }
}

/** How many program days an exercise is on. */
function daysWith(days: ProgramDay[], exerciseId: string): number {
  return days.filter((day) => day.exercises.some((entry) => entry.exerciseId === exerciseId)).length;
}

/**
 * Places a light week's sets into `sessions` sessions. In program order,
 * each exercise is split as evenly as possible, bigger pieces first, into
 * as many pieces as the smallest of the sessions, the program days it's on
 * and its sets (at least one). Each piece goes to the session with the
 * fewest sets so far that doesn't have the exercise yet, the lowest on a
 * tie. Sessions left empty are dropped.
 */
export function placeInSessions(sets: WeeklySets[], programDays: ProgramDay[], sessions: number): ProgramDay[] {
  const count = Math.max(1, Math.floor(sessions));
  const placed: ProgramDayExercise[][] = Array.from({ length: count }, () => []);
  const totals: number[] = Array.from({ length: count }, () => 0);

  for (const { exerciseId, weeklySets } of sets) {
    const total = Math.floor(weeklySets);
    if (total <= 0) {
      continue;
    }
    const pieces = Math.max(1, Math.min(count, daysWith(programDays, exerciseId), total));
    const base = Math.floor(total / pieces);
    const larger = total % pieces;
    const used = new Set<number>();

    for (let piece = 0; piece < pieces; piece += 1) {
      const size = base + (piece < larger ? 1 : 0);
      let best = -1;
      for (let session = 0; session < count; session += 1) {
        if (!used.has(session) && (best === -1 || totals[session] < totals[best])) {
          best = session;
        }
      }
      used.add(best);
      totals[best] += size;
      placed[best].push({ exerciseId, sets: size });
    }
  }

  return placed.filter((exercises) => exercises.length > 0).map((exercises) => ({ exercises }));
}

/**
 * The most sessions a light week of `sets` can take: no more than
 * `maxSessions`, and no more than `placeInSessions` can fill, so every
 * session it offers has something in it. At least 1.
 */
export function mostSessions(sets: WeeklySets[], programDays: ProgramDay[]): number {
  for (let count = maxSessions(programDays); count > 1; count -= 1) {
    if (placeInSessions(sets, programDays, count).length === count) {
      return count;
    }
  }
  return 1;
}

/** Whether a muscle group can be pushed up a tier in a big week, and why not. */
export type PushStatus = 'pushable' | 'top' | 'no-exercise';

export type PushOption = {
  muscleGroup: MuscleGroup;
  /** The group's tier in the usual week, 0 for none yet. */
  tier: Tier;
  status: PushStatus;
  /** The pushing exercise: the exercise of the usual week with the most sets that works the group directly. */
  exerciseId: string | null;
};

/** The exercise extra sets for a group go to, or `null` when no exercise of the usual week on a day works it directly. */
function pushingExercise(
  group: MuscleGroup,
  usual: WeeklySets[],
  days: ProgramDay[],
  exercisesById: Map<string, Exercise>
): string | null {
  let best: WeeklySets | null = null;
  for (const entry of usual) {
    const exercise = exercisesById.get(entry.exerciseId);
    if (!exercise || !exercise.primaryMuscles.includes(group) || daysWith(days, entry.exerciseId) === 0) {
      continue;
    }
    if (best === null || entry.weeklySets > best.weeklySets) {
      best = entry;
    }
  }
  return best?.exerciseId ?? null;
}

/** Every muscle group, in `MUSCLE_GROUPS` order, with its tier in the usual week and whether a big week can push it. */
export function pushOptions(usual: WeeklySets[], days: ProgramDay[], exerciseDb: Exercise[]): PushOption[] {
  const exercisesById = new Map(exerciseDb.map((exercise) => [exercise.id, exercise]));
  const tiers = tiersOf(usual, exerciseDb);
  return MUSCLE_GROUPS.map((muscleGroup) => {
    const tier = tiers.get(muscleGroup) ?? 0;
    const exerciseId = pushingExercise(muscleGroup, usual, days, exercisesById);
    const status: PushStatus = tier >= 5 ? 'top' : exerciseId === null ? 'no-exercise' : 'pushable';
    return { muscleGroup, tier, status, exerciseId };
  });
}

/** The usual week with extra sets added, as one pool. */
export function withExtraSets(usual: WeeklySets[], extras: WeeklySets[]): WeeklySets[] {
  return combineSets([...usual.map((entry) => ({ exerciseId: entry.exerciseId, weeklySets: entry.weeklySets })), ...extras]);
}

/**
 * A big week's extra sets. For each ticked group that can be pushed, in
 * `MUSCLE_GROUPS` order, adds one set at a time to its pushing exercise
 * until the group, counting the usual week (see `usualWeek`) and every
 * extra set so far, is at least one tier above its tier in the usual week.
 * Returns the extra sets per exercise in the usual week's order, leaving
 * out exercises with none.
 */
export function bigWeekExtraSets(
  usual: WeeklySets[],
  days: ProgramDay[],
  groups: MuscleGroup[],
  exerciseDb: Exercise[]
): WeeklySets[] {
  const db = exercisesIn([usual], exerciseDb);
  const ticked = new Set(groups);
  const extra = new Map<string, number>();
  const extras = () => [...extra].map(([exerciseId, weeklySets]) => ({ exerciseId, weeklySets }));

  for (const option of pushOptions(usual, days, db)) {
    if (!ticked.has(option.muscleGroup) || option.status !== 'pushable' || option.exerciseId === null) {
      continue;
    }
    const goal = option.tier + 1;
    for (let added = 0; added < MAX_EXTRA_SETS_PER_GROUP; added += 1) {
      const tier = tiersOf(withExtraSets(usual, extras()), db).get(option.muscleGroup) ?? 0;
      if (tier >= goal) {
        break;
      }
      extra.set(option.exerciseId, (extra.get(option.exerciseId) ?? 0) + 1);
    }
  }

  return usual.flatMap((entry) => {
    const sets = extra.get(entry.exerciseId) ?? 0;
    return sets > 0 ? [{ exerciseId: entry.exerciseId, weeklySets: sets }] : [];
  });
}

function dayTotal(day: ProgramDay): number {
  return day.exercises.reduce((total, entry) => total + entry.sets, 0);
}

/**
 * Puts a big week's extra sets on the program days: exercise by exercise
 * in the order given, one set at a time, on the day that already has the
 * exercise and has the fewest sets so far, the lowest on a tie. No day is
 * added, and a day without the exercise never gets it.
 */
export function placeExtraSets(days: ProgramDay[], extras: WeeklySets[]): ProgramDay[] {
  const placed = days.map((day) => ({ exercises: day.exercises.map((entry) => ({ ...entry })) }));

  for (const { exerciseId, weeklySets } of extras) {
    for (let set = 0; set < weeklySets; set += 1) {
      let best = -1;
      placed.forEach((day, index) => {
        if (!day.exercises.some((entry) => entry.exerciseId === exerciseId)) {
          return;
        }
        if (best === -1 || dayTotal(day) < dayTotal(placed[best])) {
          best = index;
        }
      });
      if (best === -1) {
        break;
      }
      const entry = placed[best].exercises.find((candidate) => candidate.exerciseId === exerciseId);
      if (entry) {
        entry.sets += 1;
      }
    }
  }

  return placed;
}

type DescribedWeek = Pick<WeekAdjustment, 'kind' | 'days' | 'pushedGroups'>;

function sessionCount(week: DescribedWeek): number {
  return week.days.filter(isTrainingDay).length;
}

function groupNames(week: DescribedWeek): string {
  return (week.pushedGroups ?? []).map(displayName).join(', ');
}

/** "Light week: 2 sessions" or "Big week: Chest, Lats", as the workout tracker's day picker shows it. */
export function weekLine(week: DescribedWeek): string {
  if (week.kind === 'light') {
    return `Light week: ${countOf(sessionCount(week), 'session')}`;
  }
  const names = groupNames(week);
  return names ? `Big week: ${names}` : 'Big week';
}

/** "Using a light week, 2 sessions." or "Using a big week for Chest, Lats.", as `/week` shows a saved week. */
export function savedWeekLine(week: DescribedWeek): string {
  if (week.kind === 'light') {
    return `Using a light week, ${countOf(sessionCount(week), 'session')}.`;
  }
  const names = groupNames(week);
  return names ? `Using a big week for ${names}.` : 'Using a big week.';
}
