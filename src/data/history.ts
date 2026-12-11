import { countSets } from './workout';
import type { FinishedWorkout } from './workout';

/**
 * History groups finished workouts into weeks. A week runs from Monday at
 * midnight to the end of Sunday, in the device's local time, and a workout
 * belongs to the day it started. See `openspec/specs/history/spec.md`.
 */

const DAYS_PER_WEEK = 7;

/** The day markers' letters, Monday first. */
export const DAY_LETTERS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'] as const;

const WEEKDAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'] as const;

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'] as const;

/** One exercise's logged sets in a week, in the shape the muscle group tiers take as weekly sets. */
export type LoggedExerciseSets = {
  exerciseId: string;
  weeklySets: number;
};

/** A week with at least one workout. */
export type HistoryWeek = {
  kind: 'week';
  /** Monday at midnight, local time. */
  start: Date;
  workouts: number;
  /** Every set logged in the week's workouts. */
  sets: number;
  /** Monday first: whether a workout started on that day. */
  daysWorkedOut: boolean[];
  /** Each exercise with sets logged this week, in the order it was first done. */
  exerciseSets: LoggedExerciseSets[];
};

/** One or more weeks in a row with no workouts. */
export type HistoryGap = {
  kind: 'gap';
  /** The Monday the first empty week starts on. */
  start: Date;
  /** The Sunday the last empty week ends on. */
  end: Date;
  weeks: number;
};

export type HistoryEntry = HistoryWeek | HistoryGap;

export type History = {
  /** Workouts with a readable start time. */
  workouts: number;
  /** Weeks from the earliest workout's week through the last one listed. */
  weeks: number;
  /** Newest first. */
  entries: HistoryEntry[];
};

/** A date's midnight, `days` days later. Built from the local date, so a daylight saving change can't shift it. */
function addDays(date: Date, days: number): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + days);
}

/** 0 for Monday up to 6 for Sunday. */
function dayOfWeek(date: Date): number {
  return (date.getDay() + 6) % DAYS_PER_WEEK;
}

/** Monday at midnight, local time, of the week `date` falls in. */
export function startOfWeek(date: Date): Date {
  return addDays(date, -dayOfWeek(date));
}

type DatedWorkout = { workout: FinishedWorkout; startedAt: Date };

/** When the workout started, or `null` when its `startedAt` isn't a readable time. */
function startedAt(workout: FinishedWorkout): Date | null {
  const date = new Date(workout.startedAt);
  return Number.isNaN(date.getTime()) ? null : date;
}

function weekOf(start: Date, dated: DatedWorkout[]): HistoryWeek {
  const daysWorkedOut = Array.from({ length: DAYS_PER_WEEK }, () => false);
  const setsById = new Map<string, number>();
  let sets = 0;

  // Oldest first, so each exercise is listed in the order it was first done.
  const inOrder = [...dated].sort((a, b) => a.startedAt.getTime() - b.startedAt.getTime());
  for (const { workout, startedAt: date } of inOrder) {
    daysWorkedOut[dayOfWeek(date)] = true;
    for (const exercise of workout.exercises) {
      if (exercise.sets.length === 0) {
        continue;
      }
      sets += exercise.sets.length;
      setsById.set(exercise.exerciseId, (setsById.get(exercise.exerciseId) ?? 0) + exercise.sets.length);
    }
  }

  return {
    kind: 'week',
    start,
    workouts: dated.length,
    sets,
    daysWorkedOut,
    exerciseSets: [...setsById].map(([exerciseId, weeklySets]) => ({ exerciseId, weeklySets })),
  };
}

/**
 * Every week from the earliest workout's week through the current week (or
 * the latest workout's week, if that's later), newest first. Weeks with
 * workouts are listed one by one; a run of empty weeks becomes one gap.
 * Workouts whose start isn't a readable time are left out. Reads the
 * workouts and changes nothing.
 */
export function buildHistory(workouts: FinishedWorkout[], now: Date): History {
  const dated = workouts.flatMap((workout): DatedWorkout[] => {
    const date = startedAt(workout);
    return date ? [{ workout, startedAt: date }] : [];
  });
  if (dated.length === 0) {
    return { workouts: 0, weeks: 0, entries: [] };
  }

  const byWeek = new Map<number, DatedWorkout[]>();
  for (const entry of dated) {
    const key = startOfWeek(entry.startedAt).getTime();
    byWeek.set(key, [...(byWeek.get(key) ?? []), entry]);
  }

  const weekStarts = [...byWeek.keys()];
  const first = new Date(Math.min(...weekStarts));
  const last = new Date(Math.max(...weekStarts, startOfWeek(now).getTime()));

  const oldestFirst: HistoryEntry[] = [];
  let weeks = 0;
  for (let start = first; start.getTime() <= last.getTime(); start = addDays(start, DAYS_PER_WEEK)) {
    weeks += 1;
    const inWeek = byWeek.get(start.getTime());
    if (inWeek) {
      oldestFirst.push(weekOf(start, inWeek));
      continue;
    }
    const end = addDays(start, DAYS_PER_WEEK - 1);
    const previous = oldestFirst[oldestFirst.length - 1];
    if (previous && previous.kind === 'gap') {
      oldestFirst[oldestFirst.length - 1] = { ...previous, end, weeks: previous.weeks + 1 };
    } else {
      oldestFirst.push({ kind: 'gap', start, end, weeks: 1 });
    }
  }

  return { workouts: dated.length, weeks, entries: oldestFirst.reverse() };
}

function countOf(count: number, noun: string): string {
  return `${count} ${noun}${count === 1 ? '' : 's'}`;
}

/** "Dec 7", or "Dec 29, 2025" when it isn't the current year. */
export function formatDate(date: Date, now: Date): string {
  const day = `${MONTHS[date.getMonth()]} ${date.getDate()}`;
  return date.getFullYear() === now.getFullYear() ? day : `${day}, ${date.getFullYear()}`;
}

/** "Week of Dec 7", by the Monday the week starts on. */
export function weekTitle(start: Date, now: Date): string {
  return `Week of ${formatDate(start, now)}`;
}

/** "2 workouts · 9 sets". */
export function weekSummary(week: HistoryWeek): string {
  return `${countOf(week.workouts, 'workout')} · ${countSets(week.sets)}`;
}

/** A day marker's label: "Wednesday, Dec 9: worked out", or "...: no workout". `dayIndex` 0 is Monday. */
export function dayLabel(weekStart: Date, dayIndex: number, workedOut: boolean, now: Date): string {
  const date = formatDate(addDays(weekStart, dayIndex), now);
  return `${WEEKDAYS[dayIndex]}, ${date}: ${workedOut ? 'worked out' : 'no workout'}`;
}

/** "No workouts for 2 weeks". */
export function gapTitle(gap: HistoryGap): string {
  return `No workouts for ${countOf(gap.weeks, 'week')}`;
}

/** "Nov 23 – Dec 6": the first Monday to the last Sunday. */
export function gapDates(gap: HistoryGap, now: Date): string {
  return `${formatDate(gap.start, now)} – ${formatDate(gap.end, now)}`;
}

/** "6 workouts in 4 weeks". */
export function historySummary(history: History): string {
  return `${countOf(history.workouts, 'workout')} in ${countOf(history.weeks, 'week')}`;
}

/** "2026-12-07": a week's Monday as a stable id. */
export function weekKey(start: Date): string {
  const month = String(start.getMonth() + 1).padStart(2, '0');
  const day = String(start.getDate()).padStart(2, '0');
  return `${start.getFullYear()}-${month}-${day}`;
}
