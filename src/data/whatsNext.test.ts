import { weekStartOf } from './flexibleWeek';
import type { WeekAdjustment } from './flexibleWeek';
import type { Program, ProgramDay } from './programStorage';
import type { FinishedWorkout, Workout } from './workout';
import { whatsNext } from './whatsNext';
import type { Exercise } from './exercises';

const exercises: Exercise[] = [
  { id: 'bench-press', name: 'Bench Press', primaryMuscles: ['chest'], secondaryMuscles: ['triceps'], equipment: ['barbell'] },
  { id: 'squat', name: 'Squat', primaryMuscles: ['quads'], secondaryMuscles: ['glutes'], equipment: ['barbell'] },
  { id: 'pull-up', name: 'Pull-Up', primaryMuscles: ['lats'], secondaryMuscles: ['biceps'], equipment: ['pull_up_bar'] },
] as Exercise[];
const exercisesById = new Map(exercises.map((exercise) => [exercise.id, exercise]));

/** Thursday, December 10, 2026, local time. */
const now = new Date(2026, 11, 10, 12);

const threeDays: ProgramDay[] = [
  { exercises: [{ exerciseId: 'bench-press', sets: 3 }, { exerciseId: 'squat', sets: 2 }] },
  { exercises: [{ exerciseId: 'pull-up', sets: 4 }] },
  { exercises: [{ exerciseId: 'squat', sets: 3 }] },
];

function program(days: ProgramDay[] = threeDays): Program {
  return {
    exercises: [
      { exerciseId: 'bench-press', weeklySets: 3, reps: 10, weight: 135, restSeconds: 90 },
      { exerciseId: 'squat', weeklySets: 5, reps: 5, weight: 225, restSeconds: 120 },
      { exerciseId: 'pull-up', weeklySets: 4, reps: null, weight: null, restSeconds: 90 },
    ],
    days,
    warmupExerciseIds: [],
    updatedAt: '2026-01-01T00:00:00.000Z',
  };
}

/** A finished workout of `dayNumber`, started at noon local time on December `date`, 2026. */
function finished(dayNumber: number, date: number): FinishedWorkout {
  const startedAt = new Date(2026, 11, date, 12);
  return { dayNumber, startedAt: startedAt.toISOString(), finishedAt: startedAt.toISOString(), exercises: [] };
}

function next(overrides: Partial<Parameters<typeof whatsNext>[0]> = {}) {
  return whatsNext({ program: program(), week: null, current: null, finished: [], exercisesById, now, ...overrides });
}

describe('whatsNext', () => {
  it('is Day 1 with nothing done yet, listing its exercises and sets', () => {
    expect(next()).toEqual({
      kind: 'next',
      dayNumber: 1,
      exercises: [
        { name: 'Bench Press', sets: 3 },
        { name: 'Squat', sets: 2 },
      ],
      totalSets: 5,
      week: null,
    });
  });

  it('is the day after the ones done this week', () => {
    expect(next({ finished: [finished(1, 7)] })).toMatchObject({ kind: 'next', dayNumber: 2 });
  });

  it('is the first day not done, when days were done out of order', () => {
    expect(next({ finished: [finished(2, 7)] })).toMatchObject({ kind: 'next', dayNumber: 1 });
  });

  it('ignores workouts from last week', () => {
    expect(next({ finished: [finished(1, 1), finished(2, 3), finished(3, 5)] })).toMatchObject({ kind: 'next', dayNumber: 1 });
  });

  it('skips days with nothing on them', () => {
    const days = [threeDays[0], { exercises: [] }, threeDays[2]];
    expect(next({ program: program(days), finished: [finished(1, 7)] })).toMatchObject({ kind: 'next', dayNumber: 3 });
  });

  it('says the week is done once every day with exercises is done', () => {
    expect(next({ finished: [finished(1, 7), finished(3, 8), finished(2, 9)] })).toEqual({
      kind: 'week-done',
      week: null,
      nextWeekDayNumber: 1,
    });
  });

  it("names next week's first day with exercises once the week is done", () => {
    const days = [{ exercises: [] }, threeDays[1]];
    expect(next({ program: program(days), finished: [finished(2, 7)] })).toMatchObject({ kind: 'week-done', nextWeekDayNumber: 2 });
  });

  it('counts a workout started at midnight on Monday, and not one late on Sunday', () => {
    const at = (date: number, hour: number, minute: number, dayNumber: number): FinishedWorkout => {
      const startedAt = new Date(2026, 11, date, hour, minute).toISOString();
      return { dayNumber, startedAt, finishedAt: startedAt, exercises: [] };
    };
    expect(next({ finished: [at(6, 23, 59, 1)] })).toMatchObject({ kind: 'next', dayNumber: 1 });
    expect(next({ finished: [at(7, 0, 0, 1)] })).toMatchObject({ kind: 'next', dayNumber: 2 });
  });

  it('says a workout is in progress before anything else', () => {
    const current: Workout = { dayNumber: 2, startedAt: now.toISOString(), exercises: [] };
    expect(next({ current })).toEqual({ kind: 'in-progress', dayNumber: 2 });
  });

  it('says there is no program when none of its exercises are known', () => {
    expect(next({ program: null })).toEqual({ kind: 'no-program' });
    const unknown = { ...program(), exercises: [{ exerciseId: 'gone', weeklySets: 3, reps: 10, weight: null, restSeconds: 90 }] };
    expect(next({ program: unknown })).toEqual({ kind: 'no-program' });
  });

  it('says the program is not split when no day has exercises', () => {
    expect(next({ program: program([]) })).toEqual({ kind: 'not-split' });
    expect(next({ program: program([{ exercises: [] }]) })).toEqual({ kind: 'not-split' });
  });

  it('leaves out exercises that are no longer in the program or the exercise database', () => {
    const days = [{ exercises: [{ exerciseId: 'gone', sets: 2 }, { exerciseId: 'squat', sets: 2 }] }];
    expect(next({ program: program(days) })).toMatchObject({ exercises: [{ name: 'Squat', sets: 2 }], totalSets: 2 });
  });

  describe('with a light or big week', () => {
    const lightWeek: WeekAdjustment = {
      weekStart: weekStartOf(now),
      kind: 'light',
      days: [
        { exercises: [{ exerciseId: 'pull-up', sets: 3 }] },
        { exercises: [{ exerciseId: 'squat', sets: 2 }] },
      ],
      sessions: 2,
      // Tuesday, December 8, noon.
      updatedAt: new Date(2026, 11, 8, 12).toISOString(),
    };

    it("uses that week's days", () => {
      expect(next({ week: lightWeek })).toEqual({
        kind: 'next',
        dayNumber: 1,
        exercises: [{ name: 'Pull-Up', sets: 3 }],
        totalSets: 3,
        week: lightWeek,
      });
    });

    it('counts only workouts started after it was saved', () => {
      expect(next({ week: lightWeek, finished: [finished(1, 7)] })).toMatchObject({ kind: 'next', dayNumber: 1 });
      expect(next({ week: lightWeek, finished: [finished(1, 9)] })).toMatchObject({ kind: 'next', dayNumber: 2 });
      expect(next({ week: lightWeek, finished: [finished(1, 9), finished(2, 10)] })).toEqual({
        kind: 'week-done',
        week: lightWeek,
        nextWeekDayNumber: 1,
      });
    });

    it('counts workouts from before a big week was saved, since its days are the usual ones with extra sets', () => {
      const bigWeek: WeekAdjustment = {
        weekStart: weekStartOf(now),
        kind: 'big',
        days: threeDays.map((day) => ({ exercises: day.exercises.map((entry) => ({ ...entry, sets: entry.sets + 1 })) })),
        pushedGroups: ['chest'],
        // Wednesday, December 9, noon.
        updatedAt: new Date(2026, 11, 9, 12).toISOString(),
      };
      expect(next({ week: bigWeek, finished: [finished(1, 7), finished(2, 8)] })).toMatchObject({
        kind: 'next',
        dayNumber: 3,
        totalSets: 4,
        week: bigWeek,
      });
    });

    it('falls back to the program when nothing in it is still in the program', () => {
      const stale = { ...lightWeek, days: [{ exercises: [{ exerciseId: 'gone', sets: 3 }] }] };
      expect(next({ week: stale })).toMatchObject({ kind: 'next', dayNumber: 1, totalSets: 5, week: null });
    });
  });
});
