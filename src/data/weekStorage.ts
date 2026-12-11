import AsyncStorage from '@react-native-async-storage/async-storage';

import { MAX_DAYS } from './dayPlan';
import { isWeekOf, isWeekStart, weekStartOf } from './flexibleWeek';
import type { WeekAdjustment, WeekKind } from './flexibleWeek';
import type { ProgramDay, ProgramDayExercise } from './programStorage';
import { MUSCLE_GROUPS } from '@/muscleGroupTiers';

const WEEK_KEY = 'week';

/** What `/week` saves: a light week with its sessions, or a big week with its groups. */
export type WeekChoice =
  | { kind: 'light'; days: ProgramDay[]; sessions: number }
  | { kind: 'big'; days: ProgramDay[]; pushedGroups: string[] };

/**
 * Saves a light or big week for the week `now` is in, under the `week` key,
 * replacing any before it. The program is never touched. Returns what was saved.
 */
export async function saveWeek(choice: WeekChoice, now: Date): Promise<WeekAdjustment> {
  const base = { weekStart: weekStartOf(now), kind: choice.kind, days: choice.days };
  const week: WeekAdjustment =
    choice.kind === 'light'
      ? { ...base, sessions: choice.sessions, updatedAt: now.toISOString() }
      : { ...base, pushedGroups: choice.pushedGroups, updatedAt: now.toISOString() };
  await AsyncStorage.setItem(WEEK_KEY, JSON.stringify(week));
  return week;
}

/** Goes back to the usual plan for this week. */
export async function clearWeek(): Promise<void> {
  await AsyncStorage.removeItem(WEEK_KEY);
}

/**
 * The week saved for the week `now` is in, or `null`. A week saved for any
 * other week reads as `null`, so each week starts on the usual plan.
 * Anything that can't be read or doesn't fit also reads as `null`, never as
 * part of a week.
 */
export async function getWeek(now: Date): Promise<WeekAdjustment | null> {
  try {
    const raw = await AsyncStorage.getItem(WEEK_KEY);
    const week = raw === null ? null : readWeek(JSON.parse(raw));
    return week && isWeekOf(week.weekStart, now) ? week : null;
  } catch {
    return null;
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isWholeNumber(value: unknown, minimum: number): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= minimum;
}

function readEntry(value: unknown): ProgramDayExercise | null {
  if (!isRecord(value)) {
    return null;
  }
  const { exerciseId, sets } = value;
  return typeof exerciseId === 'string' && isWholeNumber(sets, 1) ? { exerciseId, sets } : null;
}

function readDay(value: unknown): ProgramDay | null {
  if (!isRecord(value) || !Array.isArray(value.exercises)) {
    return null;
  }
  const exercises = value.exercises.map(readEntry);
  if (exercises.some((entry) => entry === null)) {
    return null;
  }
  const kept = exercises.filter((entry): entry is ProgramDayExercise => entry !== null);
  if (new Set(kept.map((entry) => entry.exerciseId)).size !== kept.length) {
    return null;
  }
  return { exercises: kept };
}

function readKind(value: unknown): WeekKind | null {
  return value === 'light' || value === 'big' ? value : null;
}

function isMuscleGroupId(value: unknown): value is string {
  return typeof value === 'string' && (MUSCLE_GROUPS as readonly string[]).includes(value);
}

/**
 * A saved week, or `null` when it doesn't fit: `weekStart` a `YYYY-MM-DD`
 * date, at least one day, and a light week with its sessions and no
 * groups, or a big week with at least one known muscle group and no
 * sessions.
 */
function readWeek(value: unknown): WeekAdjustment | null {
  if (!isRecord(value)) {
    return null;
  }
  const { weekStart, days, sessions, pushedGroups, updatedAt } = value;
  const kind = readKind(value.kind);
  if (!isWeekStart(weekStart)) {
    return null;
  }
  if (kind === null || typeof updatedAt !== 'string') {
    return null;
  }
  if (!Array.isArray(days) || days.length === 0 || days.length > MAX_DAYS) {
    return null;
  }
  const readDays = days.map(readDay);
  if (readDays.some((day) => day === null)) {
    return null;
  }

  const week: WeekAdjustment = {
    weekStart,
    kind,
    days: readDays.filter((day): day is ProgramDay => day !== null),
    updatedAt,
  };
  if (kind === 'light') {
    if (!isWholeNumber(sessions, 1) || pushedGroups !== undefined) {
      return null;
    }
    week.sessions = sessions;
  } else {
    if (
      sessions !== undefined ||
      !Array.isArray(pushedGroups) ||
      pushedGroups.length === 0 ||
      !pushedGroups.every(isMuscleGroupId)
    ) {
      return null;
    }
    week.pushedGroups = pushedGroups;
  }
  return week;
}
