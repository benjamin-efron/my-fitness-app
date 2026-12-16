import type { Exercise } from './exercises';
import type { WeekAdjustment } from './flexibleWeek';
import { startOfWeek } from './history';
import type { Program, ProgramDay } from './programStorage';
import type { FinishedWorkout, Workout } from './workout';

/**
 * What the home screen shows as next. See
 * `openspec/specs/home-screen/spec.md`.
 */

export type NextExercise = { name: string; sets: number };

export type WhatsNext =
  | { kind: 'in-progress'; dayNumber: number }
  /** `week` is this week's light or big week when its days are the ones used. */
  | { kind: 'next'; dayNumber: number; exercises: NextExercise[]; totalSets: number; week: WeekAdjustment | null }
  /** `nextWeekDayNumber` is the program's first day with exercises, which next week starts on. */
  | { kind: 'week-done'; week: WeekAdjustment | null; nextWeekDayNumber: number }
  | { kind: 'no-program' }
  | { kind: 'not-split' };

type Input = {
  program: Program | null;
  /** This week's light or big week, as `getWeek` reads it. */
  week: WeekAdjustment | null;
  current: Workout | null;
  finished: FinishedWorkout[];
  exercisesById: Map<string, Exercise>;
  now: Date;
};

/**
 * Each day's exercises that are in the exercise database and the program's
 * weekly targets, as the workout tracker lists them.
 */
function listDays(days: ProgramDay[], program: Program, exercisesById: Map<string, Exercise>): NextExercise[][] {
  const targets = new Set(program.exercises.map((target) => target.exerciseId));
  return days.map((day) =>
    day.exercises.flatMap((entry) => {
      const exercise = exercisesById.get(entry.exerciseId);
      return exercise && targets.has(entry.exerciseId) ? [{ name: exercise.name, sets: entry.sets }] : [];
    })
  );
}

/**
 * An unfinished workout comes first. Otherwise it's the first day with
 * exercises that no finished workout this week has done, from the same days
 * the workout tracker offers. When a light week is in use, only workouts
 * started after it was saved count, since its days replace the ones before.
 * A big week keeps the usual days with extra sets, so everything this week
 * counts.
 */
export function whatsNext({ program, week, current, finished, exercisesById, now }: Input): WhatsNext {
  if (current) {
    return { kind: 'in-progress', dayNumber: current.dayNumber };
  }
  if (!program || !program.exercises.some((target) => exercisesById.has(target.exerciseId))) {
    return { kind: 'no-program' };
  }
  const programDays = listDays(program.days, program, exercisesById);
  if (!programDays.some((day) => day.length > 0)) {
    return { kind: 'not-split' };
  }
  const weekDays = week ? listDays(week.days, program, exercisesById) : null;
  const usesWeek = week !== null && weekDays !== null && weekDays.some((day) => day.length > 0);
  const days = usesWeek && weekDays ? weekDays : programDays;
  const usedWeek = usesWeek ? week : null;

  const weekStart = startOfWeek(now).getTime();
  const savedAt = usedWeek?.kind === 'light' ? new Date(usedWeek.updatedAt).getTime() : Number.NaN;
  const countsFrom = Number.isNaN(savedAt) ? weekStart : Math.max(weekStart, savedAt);
  const done = new Set(
    finished
      .filter((workout) => {
        const started = new Date(workout.startedAt).getTime();
        return !Number.isNaN(started) && started >= countsFrom && started < weekEnd(now).getTime();
      })
      .map((workout) => workout.dayNumber)
  );

  const index = days.findIndex((day, position) => day.length > 0 && !done.has(position + 1));
  if (index === -1) {
    const nextWeekDayNumber = programDays.findIndex((day) => day.length > 0) + 1;
    return { kind: 'week-done', week: usedWeek, nextWeekDayNumber };
  }
  const exercises = days[index];
  return {
    kind: 'next',
    dayNumber: index + 1,
    exercises,
    totalSets: exercises.reduce((sum, entry) => sum + entry.sets, 0),
    week: usedWeek,
  };
}

/** Next Monday at midnight, local time. */
function weekEnd(now: Date): Date {
  const start = startOfWeek(now);
  return new Date(start.getFullYear(), start.getMonth(), start.getDate() + 7);
}
