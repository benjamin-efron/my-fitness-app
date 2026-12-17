import { countSets } from './workout';
import type { FinishedWorkout } from './workout';

/**
 * History lays finished workouts out on a calendar, a month at a time, in
 * whole weeks. A week runs from Monday at midnight to the end of Sunday, in
 * the device's local time, and a workout belongs to the day it started. See
 * `openspec/specs/history/spec.md`.
 */

const DAYS_PER_WEEK = 7;

/** The calendar's column letters, Monday first. */
export const DAY_LETTERS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'] as const;

const WEEKDAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'] as const;

const MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
] as const;

/** One exercise's logged sets in a week, in the shape the muscle group tiers take as weekly sets. */
export type LoggedExerciseSets = {
  exerciseId: string;
  weeklySets: number;
};

export type HistoryDay = {
  /** Midnight, local time. */
  date: Date;
  /** False for the days of the months either side that fill out the first and last weeks. */
  inMonth: boolean;
  isToday: boolean;
  /** The workouts that started on this day, in the order they were done. */
  workouts: FinishedWorkout[];
};

/** One row of the calendar. */
export type HistoryWeek = {
  /** Monday at midnight, local time. */
  start: Date;
  /** Seven days, Monday first. */
  days: HistoryDay[];
  workouts: number;
  /** Every set logged in the week's workouts. */
  sets: number;
  /** False for a week still to come. */
  started: boolean;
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

/** The first of the month at midnight, `months` months after the one `date` is in. */
export function startOfMonth(date: Date, months = 0): Date {
  return new Date(date.getFullYear(), date.getMonth() + months, 1);
}

type DatedWorkout = { workout: FinishedWorkout; startedAt: Date };

/** The workouts in the order they were done, without any whose `startedAt` isn't a readable time. */
function inOrder(workouts: FinishedWorkout[]): DatedWorkout[] {
  return workouts
    .map((workout) => ({ workout, startedAt: new Date(workout.startedAt) }))
    .filter(({ startedAt }) => !Number.isNaN(startedAt.getTime()))
    .sort((a, b) => a.startedAt.getTime() - b.startedAt.getTime());
}

/** Every set logged in a workout. */
export function loggedSets(workout: FinishedWorkout): number {
  return workout.exercises.reduce((sum, exercise) => sum + exercise.sets.length, 0);
}

/** The workouts that started on the day `date` falls in, in the order they were done. */
export function workoutsOnDay(workouts: FinishedWorkout[], date: Date): FinishedWorkout[] {
  const day = addDays(date, 0).getTime();
  return inOrder(workouts)
    .filter(({ startedAt }) => addDays(startedAt, 0).getTime() === day)
    .map(({ workout }) => workout);
}

/** The day of the latest workout, or `null` with none. */
export function latestDay(workouts: FinishedWorkout[]): Date | null {
  const latest = inOrder(workouts).at(-1);
  return latest ? addDays(latest.startedAt, 0) : null;
}

/** The workouts of the week `date` falls in, in the order they were done. */
export function workoutsInWeek(workouts: FinishedWorkout[], date: Date): FinishedWorkout[] {
  const start = startOfWeek(date).getTime();
  return inOrder(workouts)
    .filter(({ startedAt }) => startOfWeek(startedAt).getTime() === start)
    .map(({ workout }) => workout);
}

/** Each exercise's logged sets in the week `date` falls in, in the order each was first done. */
export function loggedSetsInWeek(workouts: FinishedWorkout[], date: Date): LoggedExerciseSets[] {
  const setsById = new Map<string, number>();
  for (const { exerciseId, sets } of workoutsInWeek(workouts, date).flatMap((workout) => workout.exercises)) {
    if (sets.length > 0) {
      setsById.set(exerciseId, (setsById.get(exerciseId) ?? 0) + sets.length);
    }
  }
  return [...setsById].map(([exerciseId, weeklySets]) => ({ exerciseId, weeklySets }));
}

/** The calendar rows of the month starting at `month`: whole weeks, so the first and last can reach into the months either side. */
export function monthWeeks(workouts: FinishedWorkout[], month: Date, now: Date): HistoryWeek[] {
  const byDay = new Map<number, FinishedWorkout[]>();
  for (const { workout, startedAt } of inOrder(workouts)) {
    const day = addDays(startedAt, 0).getTime();
    byDay.set(day, [...(byDay.get(day) ?? []), workout]);
  }

  const today = addDays(now, 0).getTime();
  const nextMonth = startOfMonth(month, 1);
  const weeks: HistoryWeek[] = [];
  for (let start = startOfWeek(month); start < nextMonth; start = addDays(start, DAYS_PER_WEEK)) {
    const days = DAY_LETTERS.map((_, index): HistoryDay => {
      const date = addDays(start, index);
      return {
        date,
        inMonth: date.getMonth() === month.getMonth(),
        isToday: date.getTime() === today,
        workouts: byDay.get(date.getTime()) ?? [],
      };
    });
    const done = days.flatMap((day) => day.workouts);
    weeks.push({
      start,
      days,
      workouts: done.length,
      sets: done.reduce((sum, workout) => sum + loggedSets(workout), 0),
      started: start <= now,
    });
  }
  return weeks;
}

/**
 * The months to look through: the first workout's through this one, or
 * through the latest workout's if the phone's clock was once ahead. `null`
 * with no workouts.
 */
export function monthRange(workouts: FinishedWorkout[], now: Date): { first: Date; last: Date } | null {
  const dated = inOrder(workouts);
  if (dated.length === 0) {
    return null;
  }
  const times = [dated[0].startedAt, dated[dated.length - 1].startedAt, now].map((date) => startOfMonth(date).getTime());
  return { first: new Date(Math.min(...times)), last: new Date(Math.max(...times)) };
}

/** The day a month starts out showing: the latest worked out in it or, with none, in the days around it. */
export function dayToShow(weeks: HistoryWeek[]): Date | null {
  const workedOut = weeks.flatMap((week) => week.days).filter((day) => day.workouts.length > 0);
  const inMonth = workedOut.filter((day) => day.inMonth);
  return (inMonth.length > 0 ? inMonth : workedOut).at(-1)?.date ?? null;
}

/** "1 workout", "2 workouts". */
export function countWorkouts(count: number): string {
  return `${count} workout${count === 1 ? '' : 's'}`;
}

/** "Dec 7", or "Dec 29, 2025" when it isn't the current year. */
export function formatDate(date: Date, now: Date): string {
  const day = `${MONTHS[date.getMonth()].slice(0, 3)} ${date.getDate()}`;
  return date.getFullYear() === now.getFullYear() ? day : `${day}, ${date.getFullYear()}`;
}

/** "December 2026". */
export function monthTitle(month: Date): string {
  return `${MONTHS[month.getMonth()]} ${month.getFullYear()}`;
}

/** "Wednesday, Dec 9". */
export function dayTitle(date: Date, now: Date): string {
  return `${WEEKDAYS[dayOfWeek(date)]}, ${formatDate(date, now)}`;
}

/** A day's label: "Wednesday, Dec 9: worked out", or "...: no workout", with "Today, " first when it is. */
export function dayLabel(day: HistoryDay, now: Date): string {
  return `${day.isToday ? 'Today, ' : ''}${dayTitle(day.date, now)}: ${day.workouts.length > 0 ? 'worked out' : 'no workout'}`;
}

/** A week's label: "Week of Dec 7: 2 workouts, 12 sets". */
export function weekLabel(week: HistoryWeek, now: Date): string {
  return `Week of ${formatDate(week.start, now)}: ${countWorkouts(week.workouts)}, ${countSets(week.sets)}`;
}
