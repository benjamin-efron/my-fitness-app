import type { Exercise } from './exercises';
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
  | { kind: 'next'; dayNumber: number; exercises: NextExercise[]; totalSets: number }
  /** `nextWeekDayNumber` is the program's first day with exercises, which next week starts on. */
  | { kind: 'week-done'; nextWeekDayNumber: number }
  | { kind: 'no-program' }
  | { kind: 'not-split' };

type Input = {
  program: Program | null;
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
 * the workout tracker offers.
 */
export function whatsNext({ program, current, finished, exercisesById, now }: Input): WhatsNext {
  if (current) {
    return { kind: 'in-progress', dayNumber: current.dayNumber };
  }
  if (!program || !program.exercises.some((target) => exercisesById.has(target.exerciseId))) {
    return { kind: 'no-program' };
  }
  const days = listDays(program.days, program, exercisesById);
  if (!days.some((day) => day.length > 0)) {
    return { kind: 'not-split' };
  }

  const weekStart = startOfWeek(now).getTime();
  const done = new Set(
    finished
      .filter((workout) => {
        const started = new Date(workout.startedAt).getTime();
        return !Number.isNaN(started) && started >= weekStart && started < weekEnd(now).getTime();
      })
      .map((workout) => workout.dayNumber)
  );

  const index = days.findIndex((day, position) => day.length > 0 && !done.has(position + 1));
  if (index === -1) {
    const nextWeekDayNumber = days.findIndex((day) => day.length > 0) + 1;
    return { kind: 'week-done', nextWeekDayNumber };
  }
  const exercises = days[index];
  return {
    kind: 'next',
    dayNumber: index + 1,
    exercises,
    totalSets: exercises.reduce((sum, entry) => sum + entry.sets, 0),
  };
}

/** Next Monday at midnight, local time. */
function weekEnd(now: Date): Date {
  const start = startOfWeek(now);
  return new Date(start.getFullYear(), start.getMonth(), start.getDate() + 7);
}
