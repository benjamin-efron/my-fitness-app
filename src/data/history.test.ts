import {
  dayLabel,
  dayTitle,
  dayToShow,
  formatDate,
  loggedSetsInWeek,
  monthRange,
  monthTitle,
  monthWeeks,
  startOfWeek,
  weekLabel,
  workoutsInWeek,
} from './history';
import type { HistoryWeek } from './history';
import type { FinishedWorkout, LoggedExercise } from './workout';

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

function exercise({ exerciseId, name = exerciseId, plannedSets = 3, sets }: Logged): LoggedExercise {
  return {
    exerciseId,
    name,
    plannedSets,
    plannedReps: 10,
    plannedWeight: 100,
    sets: Array.from({ length: sets }, () => ({ reps: 10, weight: 100 })),
  };
}

function finished(started: Date | string, logged: Logged[] = [{ exerciseId: 'bench', sets: 3 }]): FinishedWorkout {
  const startedAt = typeof started === 'string' ? started : started.toISOString();
  return { dayNumber: 1, startedAt, finishedAt: startedAt, exercises: logged.map(exercise) };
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

/** The dates in a week that were worked out, such as "Dec 7". */
function workedOut(week: HistoryWeek): string[] {
  return week.days.filter((day) => day.workouts.length > 0).map((day) => formatDate(day.date, NOW));
}

/** The week starting on a date, such as "Dec 7". */
function weekFrom(weeks: HistoryWeek[], date: string): HistoryWeek {
  const found = weeks.find((week) => formatDate(week.start, NOW) === date);
  if (!found) {
    throw new Error(`No week from ${date}`);
  }
  return found;
}

const NOVEMBER = local(2026, 11, 1, 0);
const DECEMBER = local(2026, 12, 1, 0);

describe('monthWeeks', () => {
  it('covers the month in whole weeks from Monday to Sunday, marking the days outside it', () => {
    const weeks = monthWeeks([], DECEMBER, NOW);

    expect(weeks.map((week) => formatDate(week.start, NOW))).toEqual(['Nov 30', 'Dec 7', 'Dec 14', 'Dec 21', 'Dec 28']);
    expect(weeks.every((week) => week.days.length === 7)).toBe(true);
    expect(weeks[0].days.map((day) => day.inMonth)).toEqual([false, true, true, true, true, true, true]);
    expect(weeks[4].days.map((day) => day.inMonth)).toEqual([true, true, true, true, false, false, false]);
  });

  it('shows a week split between two months whole in both', () => {
    const workouts = [finished(local(2026, 11, 30)), finished(local(2026, 12, 2))];

    for (const month of [NOVEMBER, DECEMBER]) {
      const week = weekFrom(monthWeeks(workouts, month, NOW), 'Nov 30');
      expect(week.workouts).toBe(2);
      expect(workedOut(week)).toEqual(['Nov 30', 'Dec 2']);
    }
  });

  it('keeps a week off, with no workouts', () => {
    const weeks = monthWeeks([finished(local(2026, 11, 10)), finished(local(2026, 11, 24))], NOVEMBER, NOW);

    expect(weekFrom(weeks, 'Nov 16')).toMatchObject({ workouts: 0, sets: 0, started: true });
  });

  it("tells a week that hasn't started from one with no workouts", () => {
    const weeks = monthWeeks([], DECEMBER, NOW);

    expect(weeks.map((week) => week.started)).toEqual([true, true, false, false, false]);
  });

  it('counts every workout and logged set, with two workouts on one day marking it once, in the order done', () => {
    const evening = finished(local(2026, 12, 4, 19), [{ exerciseId: 'bench', sets: 4 }]);
    const morning = finished(local(2026, 12, 4, 7), [{ exerciseId: 'bench', sets: 5 }]);

    const week = weekFrom(monthWeeks([evening, morning], DECEMBER, NOW), 'Nov 30');

    expect(week).toMatchObject({ workouts: 2, sets: 9 });
    expect(workedOut(week)).toEqual(['Dec 4']);
    expect(week.days[4].workouts).toEqual([morning, evening]);
  });

  it("doesn't count planned sets that weren't done", () => {
    const workouts = [finished(local(2026, 12, 8), [{ exerciseId: 'squat', plannedSets: 4, sets: 1 }])];

    expect(weekFrom(monthWeeks(workouts, DECEMBER, NOW), 'Dec 7').sets).toBe(1);
  });

  it('counts a workout that runs past midnight on the day it started', () => {
    const workout = { ...finished(local(2026, 12, 6, 23, 30)), finishedAt: local(2026, 12, 7, 0, 30).toISOString() };

    const weeks = monthWeeks([workout], DECEMBER, NOW);

    expect(workedOut(weekFrom(weeks, 'Nov 30'))).toEqual(['Dec 6']);
    expect(weekFrom(weeks, 'Dec 7').workouts).toBe(0);
  });

  it('leaves out a workout whose start is not a readable time', () => {
    const weeks = monthWeeks([finished('not a date'), finished(local(2026, 12, 8))], DECEMBER, NOW);

    expect(weeks.reduce((sum, week) => sum + week.workouts, 0)).toBe(1);
  });

  it('marks today', () => {
    const days = monthWeeks([], DECEMBER, NOW).flatMap((week) => week.days);

    expect(days.filter((day) => day.isToday).map((day) => day.date)).toEqual([local(2026, 12, 10, 0)]);
  });
});

describe('monthRange', () => {
  it("runs from the first workout's month to this one", () => {
    expect(monthRange([finished(local(2026, 12, 7)), finished(local(2025, 10, 17))], NOW)).toEqual({
      first: local(2025, 10, 1, 0),
      last: DECEMBER,
    });
  });

  it('is only this month when every workout is in it', () => {
    expect(monthRange([finished(local(2026, 12, 7))], NOW)).toEqual({ first: DECEMBER, last: DECEMBER });
  });

  it('runs through the month of a workout dated after today, and still includes this month', () => {
    expect(monthRange([finished(local(2027, 1, 5))], NOW)).toEqual({ first: DECEMBER, last: local(2027, 1, 1, 0) });
  });

  it('is nothing when no workout has a readable start', () => {
    expect(monthRange([], NOW)).toBeNull();
    expect(monthRange([finished('not a date')], NOW)).toBeNull();
  });
});

describe('dayToShow', () => {
  it('is the latest day worked out in the month, even with a later one in the days around it', () => {
    const workouts = [finished(local(2026, 11, 17)), finished(local(2026, 11, 24)), finished(local(2026, 12, 2))];

    expect(dayToShow(monthWeeks(workouts, NOVEMBER, NOW))).toEqual(local(2026, 11, 24, 0));
  });

  it('is the latest in the days around the month when the month has none', () => {
    const workouts = [finished(local(2026, 11, 24)), finished(local(2026, 11, 30))];

    expect(dayToShow(monthWeeks(workouts, DECEMBER, NOW))).toEqual(local(2026, 11, 30, 0));
  });

  it('is nothing when none of the days shown were worked out', () => {
    expect(dayToShow(monthWeeks([finished(local(2026, 10, 6))], DECEMBER, NOW))).toBeNull();
  });
});

describe('workoutsInWeek', () => {
  it('keeps the workouts of the week a time falls in, in the order done', () => {
    const monday = finished(local(2026, 12, 7));
    const wednesday = finished(local(2026, 12, 9));

    expect(workoutsInWeek([wednesday, finished(local(2026, 12, 6)), monday], NOW)).toEqual([monday, wednesday]);
  });
});

describe('loggedSetsInWeek', () => {
  it('adds up logged sets per exercise across the week, in the order each was first done, ignoring planned sets', () => {
    const workouts = [
      finished(local(2026, 12, 9), [
        { exerciseId: 'bench', plannedSets: 3, sets: 3 },
        { exerciseId: 'pull-up', plannedSets: 4, sets: 0 },
      ]),
      finished(local(2026, 12, 7), [
        { exerciseId: 'squat', plannedSets: 4, sets: 1 },
        { exerciseId: 'bench', plannedSets: 3, sets: 2 },
      ]),
      finished(local(2026, 12, 1), [{ exerciseId: 'bench', sets: 3 }]),
    ];

    expect(loggedSetsInWeek(workouts, NOW)).toEqual([
      { exerciseId: 'squat', weeklySets: 1 },
      { exerciseId: 'bench', weeklySets: 5 },
    ]);
  });
});

describe('labels', () => {
  it('writes a date this year without the year, and another year with it', () => {
    expect(formatDate(local(2026, 12, 7), NOW)).toBe('Dec 7');
    expect(formatDate(local(2025, 12, 29), NOW)).toBe('Dec 29, 2025');
  });

  it('titles a month with its year, and a day with its weekday', () => {
    expect(monthTitle(DECEMBER)).toBe('December 2026');
    expect(dayTitle(local(2026, 12, 13), NOW)).toBe('Sunday, Dec 13');
  });

  it('labels a day with whether it was worked out', () => {
    const [week] = monthWeeks([finished(local(2026, 12, 2))], DECEMBER, NOW);

    expect(dayLabel(week.days[2], NOW)).toBe('Wednesday, Dec 2: worked out');
    expect(dayLabel(week.days[3], NOW)).toBe('Thursday, Dec 3: no workout');
  });

  it("labels a week with its workouts and sets, with one of each read in the singular", () => {
    const [first, second] = monthWeeks(
      [finished(local(2026, 12, 2), [{ exerciseId: 'bench', sets: 1 }]), finished(local(2026, 12, 7)), finished(local(2026, 12, 9))],
      DECEMBER,
      NOW
    );

    expect(weekLabel(first, NOW)).toBe('Week of Nov 30: 1 workout, 1 set');
    expect(weekLabel(second, NOW)).toBe('Week of Dec 7: 2 workouts, 6 sets');
  });
});
