import {
  buildHistory,
  dayLabel,
  formatDate,
  gapDates,
  gapTitle,
  historySummary,
  startOfWeek,
  weekKey,
  weekSummary,
  weekTitle,
} from './history';
import type { HistoryGap, HistoryWeek } from './history';
import type { FinishedWorkout, WorkoutExercise } from './workout';

/**
 * Every date here is built in the local time zone, as the screen reads them,
 * so the tests pass in any zone the machine running them is set to.
 */
function local(year: number, month: number, day: number, hour = 18, minute = 0): Date {
  return new Date(year, month - 1, day, hour, minute);
}

/** Thursday, December 10, 2026, around midday. */
const NOW = local(2026, 12, 10, 12);

type Logged = { exerciseId: string; name?: string; plannedSets?: number; sets: number };

function exercise({ exerciseId, name = exerciseId, plannedSets = 3, sets }: Logged): WorkoutExercise {
  return {
    exerciseId,
    name,
    plannedSets,
    plannedReps: 10,
    plannedWeight: 100,
    weight: 100,
    sets: Array.from({ length: sets }, () => ({ reps: 10, weight: 100 })),
  };
}

function finished(started: Date | string, logged: Logged[] = [{ exerciseId: 'bench', sets: 3 }]): FinishedWorkout {
  const startedAt = typeof started === 'string' ? started : started.toISOString();
  return { dayNumber: 1, startedAt, finishedAt: startedAt, exercises: logged.map(exercise) };
}

function weeksOf(entries: ReturnType<typeof buildHistory>['entries']): HistoryWeek[] {
  return entries.filter((entry): entry is HistoryWeek => entry.kind === 'week');
}

describe('startOfWeek', () => {
  it('returns the Monday at midnight of the week a time falls in', () => {
    expect(startOfWeek(local(2026, 12, 10, 15, 45))).toEqual(local(2026, 12, 7, 0));
  });

  it('counts Sunday as the last day of the week, not the first', () => {
    expect(startOfWeek(local(2026, 12, 13, 23, 30))).toEqual(local(2026, 12, 7, 0));
  });

  it('keeps a Monday just after midnight in its own week', () => {
    expect(startOfWeek(local(2026, 12, 14, 0, 30))).toEqual(local(2026, 12, 14, 0));
  });

  it('goes back across a month and a year', () => {
    expect(startOfWeek(local(2026, 1, 2))).toEqual(local(2025, 12, 29, 0));
  });
});

describe('buildHistory', () => {
  it('has no entries when nothing is finished', () => {
    expect(buildHistory([], NOW)).toEqual({ workouts: 0, weeks: 0, entries: [] });
  });

  it('lists weeks newest first, merging the empty weeks between them into one gap', () => {
    const history = buildHistory([finished(local(2026, 11, 17)), finished(local(2026, 12, 7))], NOW);

    expect(history.workouts).toBe(2);
    expect(history.weeks).toBe(4);
    expect(history.entries.map((entry) => [entry.kind, weekKey(entry.start)])).toEqual([
      ['week', '2026-12-07'],
      ['gap', '2026-11-23'],
      ['week', '2026-11-16'],
    ]);
    const gap = history.entries[1] as HistoryGap;
    expect(gap.weeks).toBe(2);
    expect(gap.end).toEqual(local(2026, 12, 6, 0));
  });

  it('puts a workout late on Sunday in that week and one just after midnight on Monday in the next', () => {
    const history = buildHistory([finished(local(2026, 12, 6, 23, 30)), finished(local(2026, 12, 7, 0, 30))], NOW);

    const [thisWeek, lastWeek] = weeksOf(history.entries);
    expect(weekKey(thisWeek.start)).toBe('2026-12-07');
    expect(thisWeek.daysWorkedOut).toEqual([true, false, false, false, false, false, false]);
    expect(weekKey(lastWeek.start)).toBe('2026-11-30');
    expect(lastWeek.daysWorkedOut).toEqual([false, false, false, false, false, false, true]);
  });

  it('runs through the current week even when nothing was done in it yet', () => {
    const history = buildHistory([finished(local(2026, 12, 2))], NOW);

    expect(history.entries.map((entry) => [entry.kind, weekKey(entry.start)])).toEqual([
      ['gap', '2026-12-07'],
      ['week', '2026-11-30'],
    ]);
    expect(history.weeks).toBe(2);
  });

  it('runs through the week of a workout dated after now', () => {
    const history = buildHistory([finished(local(2026, 12, 15))], NOW);

    expect(history.entries.map((entry) => [entry.kind, weekKey(entry.start)])).toEqual([['week', '2026-12-14']]);
  });

  it('leaves out a workout whose start is not a readable time', () => {
    const history = buildHistory([finished('not a date'), finished(local(2026, 12, 8))], NOW);

    expect(history.workouts).toBe(1);
    expect(history.weeks).toBe(1);
    expect(weeksOf(history.entries)).toHaveLength(1);
  });

  it('has no entries when no workout has a readable start', () => {
    expect(buildHistory([finished('not a date')], NOW)).toEqual({ workouts: 0, weeks: 0, entries: [] });
  });

  it("counts a week's workouts, its logged sets, and each day worked out once", () => {
    const history = buildHistory(
      [
        finished(local(2026, 12, 7), [
          { exerciseId: 'bench', sets: 3 },
          { exerciseId: 'squat', sets: 2 },
        ]),
        finished(local(2026, 12, 9, 7), [{ exerciseId: 'bench', sets: 2 }]),
        finished(local(2026, 12, 9, 19), [{ exerciseId: 'pull-up', sets: 2 }]),
      ],
      NOW
    );

    const [week] = weeksOf(history.entries);
    expect(week.workouts).toBe(3);
    expect(week.sets).toBe(9);
    expect(week.daysWorkedOut).toEqual([true, false, true, false, false, false, false]);
  });

  it('adds up logged sets per exercise across the week, in the order each was first done, ignoring planned sets', () => {
    const history = buildHistory(
      [
        finished(local(2026, 12, 9), [
          { exerciseId: 'bench', plannedSets: 3, sets: 3 },
          { exerciseId: 'pull-up', plannedSets: 4, sets: 0 },
        ]),
        finished(local(2026, 12, 7), [
          { exerciseId: 'squat', plannedSets: 4, sets: 1 },
          { exerciseId: 'bench', plannedSets: 3, sets: 2 },
        ]),
      ],
      NOW
    );

    const [week] = weeksOf(history.entries);
    expect(week.exerciseSets).toEqual([
      { exerciseId: 'squat', weeklySets: 1 },
      { exerciseId: 'bench', weeklySets: 5 },
    ]);
  });

  it("keeps each week's sets to that week", () => {
    const history = buildHistory(
      [finished(local(2026, 11, 17), [{ exerciseId: 'bench', sets: 3 }]), finished(local(2026, 12, 7), [{ exerciseId: 'squat', sets: 2 }])],
      NOW
    );

    const [newer, older] = weeksOf(history.entries);
    expect(newer.exerciseSets).toEqual([{ exerciseId: 'squat', weeklySets: 2 }]);
    expect(older.exerciseSets).toEqual([{ exerciseId: 'bench', weeklySets: 3 }]);
  });

  it('does not change the workouts it is given', () => {
    const workouts = [finished(local(2026, 12, 9)), finished(local(2026, 12, 7))];
    const before = JSON.stringify(workouts);

    buildHistory(workouts, NOW);

    expect(JSON.stringify(workouts)).toBe(before);
  });
});

describe('labels', () => {
  it('writes a date this year without the year, and another year with it', () => {
    expect(formatDate(local(2026, 12, 7), NOW)).toBe('Dec 7');
    expect(formatDate(local(2025, 12, 29), NOW)).toBe('Dec 29, 2025');
  });

  it('titles a week by its Monday', () => {
    expect(weekTitle(local(2026, 12, 7, 0), NOW)).toBe('Week of Dec 7');
    expect(weekTitle(local(2025, 12, 29, 0), NOW)).toBe('Week of Dec 29, 2025');
  });

  it("counts a week's workouts and sets, with one of each read in the singular", () => {
    const [week] = weeksOf(buildHistory([finished(local(2026, 12, 7), [{ exerciseId: 'bench', sets: 1 }])], NOW).entries);
    expect(weekSummary(week)).toBe('1 workout · 1 set');

    const [busier] = weeksOf(
      buildHistory(
        [finished(local(2026, 12, 7), [{ exerciseId: 'bench', sets: 5 }]), finished(local(2026, 12, 9), [{ exerciseId: 'bench', sets: 4 }])],
        NOW
      ).entries
    );
    expect(weekSummary(busier)).toBe('2 workouts · 9 sets');
  });

  it('labels each day marker with its weekday, date and whether a workout started on it', () => {
    const monday = local(2026, 12, 7, 0);
    expect(dayLabel(monday, 0, true, NOW)).toBe('Monday, Dec 7: worked out');
    expect(dayLabel(monday, 2, true, NOW)).toBe('Wednesday, Dec 9: worked out');
    expect(dayLabel(monday, 6, false, NOW)).toBe('Sunday, Dec 13: no workout');
  });

  it('describes a run of empty weeks and the dates it covers', () => {
    const two: HistoryGap = { kind: 'gap', start: local(2026, 11, 23, 0), end: local(2026, 12, 6, 0), weeks: 2 };
    const one: HistoryGap = { kind: 'gap', start: local(2026, 11, 30, 0), end: local(2026, 12, 6, 0), weeks: 1 };

    expect(gapTitle(two)).toBe('No workouts for 2 weeks');
    expect(gapDates(two, NOW)).toBe('Nov 23 – Dec 6');
    expect(gapTitle(one)).toBe('No workouts for 1 week');
    expect(gapDates(one, NOW)).toBe('Nov 30 – Dec 6');
  });

  it('adds the year to a gap date in another year', () => {
    const gap: HistoryGap = { kind: 'gap', start: local(2025, 12, 29, 0), end: local(2026, 1, 4, 0), weeks: 1 };

    expect(gapDates(gap, NOW)).toBe('Dec 29, 2025 – Jan 4');
  });

  it('counts all workouts and weeks for the line at the top', () => {
    expect(historySummary(buildHistory([finished(local(2026, 11, 17)), finished(local(2026, 12, 7))], NOW))).toBe(
      '2 workouts in 4 weeks'
    );
    expect(historySummary(buildHistory([finished(local(2026, 12, 8))], NOW))).toBe('1 workout in 1 week');
  });
});
