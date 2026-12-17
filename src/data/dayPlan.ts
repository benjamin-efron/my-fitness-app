import type { CalibrationResult } from './calibrationStorage';
import type { Exercise } from './exercises';
import { MUSCLE_GROUPS } from '@/muscleGroupTiers';
import type { ProgramDay, ProgramExerciseTarget } from './programStorage';

/** Most days a week can be split into. */
export const MAX_DAYS = 7;

/** How many days a program starts with when it has never been split. */
export const DEFAULT_DAY_COUNT = 3;

/** Seconds per rep for an approximate calibration time, and for exercises with no calibration. */
export const SECONDS_PER_REP = { short: 3, moderate: 4, long: 5 } as const;

/** Reps assumed for an exercise whose target has no reps yet. */
export const FALLBACK_REPS = 10;

export function emptyDays(count: number): ProgramDay[] {
  return Array.from({ length: count }, () => ({ exercises: [] }));
}

/** Sets of one exercise on one day, 0 when it isn't on that day. */
export function setsOnDay(day: ProgramDay, exerciseId: string): number {
  return day.exercises.find((entry) => entry.exerciseId === exerciseId)?.sets ?? 0;
}

/** Sets of one exercise across every day. */
export function placedSets(days: ProgramDay[], exerciseId: string): number {
  return days.reduce((total, day) => total + setsOnDay(day, exerciseId), 0);
}

/**
 * Returns new days with one exercise set to `sets` on one day. Zero or
 * less takes the exercise off that day; an exercise new to the day goes
 * at the end of it, so a day lists exercises in the order they were placed.
 */
export function withSetsOnDay(days: ProgramDay[], dayIndex: number, exerciseId: string, sets: number): ProgramDay[] {
  return days.map((day, index) => {
    if (index !== dayIndex) {
      return day;
    }
    if (sets <= 0) {
      return { exercises: day.exercises.filter((entry) => entry.exerciseId !== exerciseId) };
    }
    if (day.exercises.some((entry) => entry.exerciseId === exerciseId)) {
      return {
        exercises: day.exercises.map((entry) => (entry.exerciseId === exerciseId ? { ...entry, sets } : entry)),
      };
    }
    return { exercises: [...day.exercises, { exerciseId, sets }] };
  });
}

export function withDayAdded(days: ProgramDay[]): ProgramDay[] {
  return days.length >= MAX_DAYS ? days : [...days, { exercises: [] }];
}

/** Removes one day; the days after it move up a number. The last day can't be removed. */
export function withDayRemoved(days: ProgramDay[], dayIndex: number): ProgramDay[] {
  return days.length <= 1 ? days : days.filter((_, index) => index !== dayIndex);
}

/** Drops any day entry for an exercise that isn't in the program's weekly targets. */
export function withoutUnknownExercises(days: ProgramDay[], targets: ProgramExerciseTarget[]): ProgramDay[] {
  const ids = new Set(targets.map((target) => target.exerciseId));
  return days.map((day) => ({ exercises: day.exercises.filter((entry) => ids.has(entry.exerciseId)) }));
}

/** How an exercise's sets across days compare to its weekly target. */
export type Reconciliation = {
  placed: number;
  weekly: number;
  /** Placed minus weekly: below 0 means sets still to place, above 0 means more placed than the target. */
  difference: number;
};

export function reconcile(days: ProgramDay[], target: ProgramExerciseTarget): Reconciliation {
  const placed = placedSets(days, target.exerciseId);
  return { placed, weekly: target.weeklySets, difference: placed - target.weeklySets };
}

/** "3 of 6 weekly sets placed · 3 left to place", with the last part only when they don't add up. */
export function placementLine({ placed, weekly, difference }: Reconciliation): string {
  const line = `${placed} of ${weekly} weekly sets placed`;
  if (difference === 0) {
    return line;
  }
  return difference < 0 ? `${line} · ${-difference} left to place` : `${line} · ${difference} over`;
}

/** Weekly targets whose sets across days don't add up to the target. */
export function mismatchedTargets(days: ProgramDay[], targets: ProgramExerciseTarget[]): ProgramExerciseTarget[] {
  return targets.filter((target) => reconcile(days, target).difference !== 0);
}

/** Whether any day has any sets on it. */
export function hasPlacedSets(days: ProgramDay[]): boolean {
  return days.some((day) => day.exercises.length > 0);
}

export type DayMuscleGroupSets = {
  muscleGroup: string;
  /** Sets from exercises that work it as a primary muscle. */
  direct: number;
  /** Sets from exercises that work it as a secondary muscle. */
  indirect: number;
};

export type EffortCounts = {
  /** Exercises on the day at each calibration effort, 1 to 5. */
  byEffort: Record<1 | 2 | 3 | 4 | 5, number>;
  /** Exercises on the day with no calibration, so no effort. */
  notCalibrated: number;
};

export type DaySummary = {
  totalSets: number;
  muscleGroups: DayMuscleGroupSets[];
  /** Lifting and rest time, not counting the warmup. */
  estimatedSeconds: number;
  /** Names of exercises whose time is a rough guess: no precise calibration time, or no reps yet. */
  roughEstimateFor: string[];
  effort: EffortCounts;
};

/**
 * Seconds one set takes, and whether that's a rough guess. A precise
 * calibration time is how long the calibration set took at its reps to
 * failure, so it becomes a per-rep time scaled to the target's reps.
 * Otherwise reps times a per-rep rate: the calibration's short, moderate
 * or long bucket, or moderate with no calibration. Reps come from the
 * target, or a flat 10 while it has none, which also makes it a rough guess.
 */
export function secondsPerSet(
  target: ProgramExerciseTarget,
  calibration: CalibrationResult | null | undefined
): { seconds: number; rough: boolean } {
  const reps = target.reps ?? FALLBACK_REPS;
  const time = calibration?.time;
  if (time?.kind === 'precise' && calibration && calibration.repsCompleted > 0) {
    return { seconds: (time.seconds / calibration.repsCompleted) * reps, rough: target.reps === null };
  }
  const rate = time?.kind === 'approximate' ? (SECONDS_PER_REP[time.bucket] ?? SECONDS_PER_REP.moderate) : SECONDS_PER_REP.moderate;
  return { seconds: rate * reps, rough: true };
}

/**
 * Everything the Days tab shows about one day: total sets, sets per
 * muscle group, estimated time, and how many of its exercises sit at
 * each calibration effort. Entries whose exercise or target can't be
 * found are skipped, as the tier calculation does.
 */
export function summarizeDay(
  day: ProgramDay,
  targets: ProgramExerciseTarget[],
  exercisesById: Map<string, Exercise>,
  calibrations: Map<string, CalibrationResult>
): DaySummary {
  const targetsById = new Map(targets.map((target) => [target.exerciseId, target]));
  const groupSets = new Map<string, DayMuscleGroupSets>();
  const effort: EffortCounts = { byEffort: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 }, notCalibrated: 0 };
  const roughEstimateFor: string[] = [];
  let totalSets = 0;
  let estimatedSeconds = 0;

  function addGroupSets(muscleGroup: string, direct: number, indirect: number) {
    const existing = groupSets.get(muscleGroup) ?? { muscleGroup, direct: 0, indirect: 0 };
    groupSets.set(muscleGroup, { muscleGroup, direct: existing.direct + direct, indirect: existing.indirect + indirect });
  }

  for (const entry of day.exercises) {
    const exercise = exercisesById.get(entry.exerciseId);
    const target = targetsById.get(entry.exerciseId);
    if (!exercise || !target || entry.sets <= 0) {
      continue;
    }

    totalSets += entry.sets;
    for (const muscle of exercise.primaryMuscles) {
      addGroupSets(muscle, entry.sets, 0);
    }
    for (const muscle of exercise.secondaryMuscles) {
      addGroupSets(muscle, 0, entry.sets);
    }

    const calibration = calibrations.get(entry.exerciseId);
    const perSet = secondsPerSet(target, calibration);
    estimatedSeconds += entry.sets * (perSet.seconds + target.restSeconds);
    if (perSet.rough) {
      roughEstimateFor.push(exercise.name);
    }

    const rating = calibration?.effort;
    if (rating === 1 || rating === 2 || rating === 3 || rating === 4 || rating === 5) {
      effort.byEffort[rating] += 1;
    } else {
      effort.notCalibrated += 1;
    }
  }

  const order = new Map<string, number>(MUSCLE_GROUPS.map((group, index) => [group, index]));
  const muscleGroups = [...groupSets.values()].sort(
    (a, b) => (order.get(a.muscleGroup) ?? MUSCLE_GROUPS.length) - (order.get(b.muscleGroup) ?? MUSCLE_GROUPS.length)
  );

  return { totalSets, muscleGroups, estimatedSeconds, roughEstimateFor, effort };
}

/** "about 45 min", rounded to the nearest 5 minutes and never below 5 when there's any time at all. */
export function formatDuration(seconds: number): string {
  if (seconds <= 0) {
    return '0 min';
  }
  const minutes = Math.max(5, Math.round(seconds / 60 / 5) * 5);
  if (minutes < 60) {
    return `about ${minutes} min`;
  }
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return rest === 0 ? `about ${hours} h` : `about ${hours} h ${rest} min`;
}
