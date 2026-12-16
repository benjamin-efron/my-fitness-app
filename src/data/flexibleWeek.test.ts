import {
  bigWeekExtraSets,
  isWeekOf,
  isWeekStart,
  lightWeekSets,
  loggedThisWeek,
  maxSessions,
  mostSessions,
  placeExtraSets,
  placeInSessions,
  pushOptions,
  remainingSets,
  savedWeekLine,
  usableProgram,
  usualWeek,
  weekLine,
  weekStartOf,
  withExtraSets,
} from './flexibleWeek';
import type { Exercise } from './exercises';
import type { Program, ProgramDay, ProgramExerciseTarget } from './programStorage';
import type { FinishedWorkout } from './workout';
import { computeMuscleGroupTiers } from '@/muscleGroupTiers';
import type { MuscleGroup, WeeklySets } from '@/muscleGroupTiers';

function exercise(id: string, primaryMuscles: string[], secondaryMuscles: string[] = []): Exercise {
  return { id, name: id, primaryMuscles, secondaryMuscles, equipment: ['barbell'] };
}

const DB: Exercise[] = [
  exercise('bench', ['chest'], ['triceps']),
  exercise('squat', ['quads'], ['glutes']),
  exercise('pull', ['lats'], ['biceps']),
  exercise('a', ['chest']),
  exercise('b', ['chest']),
  exercise('c', ['chest']),
  exercise('fly', ['chest']),
  exercise('press', ['chest', 'triceps']),
  exercise('pushdown', ['triceps']),
];

function target(exerciseId: string, weeklySets: number): ProgramExerciseTarget {
  return { exerciseId, weeklySets, reps: 10, weight: 100, restSeconds: 90 };
}

function sets(exerciseId: string, weeklySets: number): WeeklySets {
  return { exerciseId, weeklySets };
}

function day(...entries: [string, number][]): ProgramDay {
  return { exercises: entries.map(([exerciseId, count]) => ({ exerciseId, sets: count })) };
}

/** Bench Press 7, Squat 5, Pull-Up 3. */
const TARGETS = [target('bench', 7), target('squat', 5), target('pull', 3)];

/** Day 1 Bench 4 and Squat 3, Day 2 Pull-Up 3, Day 3 Bench 3 and Squat 2. */
const DAYS = [day(['bench', 4], ['squat', 3]), day(['pull', 3]), day(['bench', 3], ['squat', 2])];

function tierOf(pool: WeeklySets[], group: MuscleGroup): number {
  return computeMuscleGroupTiers(pool, DB).find((tier) => tier.muscleGroup === group)!.currentTier;
}

/** Weekly targets above what the days place: Bench Press 10 (7 on the days), Pull-Up 6 (3 on the days), and a chest fly on no day. */
const TARGETS_ABOVE_DAYS = [target('bench', 10), target('squat', 5), target('pull', 6), target('fly', 4)];

function totalOf(pool: WeeklySets[]): number {
  return pool.reduce((total, entry) => total + entry.weeklySets, 0);
}

describe('usualWeek', () => {
  it('is the sets each target has across the days, in program order', () => {
    expect(usualWeek(TARGETS, DAYS)).toEqual([sets('bench', 7), sets('squat', 5), sets('pull', 3)]);
  });

  it('follows the days, not the weekly targets, and leaves out a target on no day', () => {
    expect(usualWeek(TARGETS_ABOVE_DAYS, DAYS)).toEqual([sets('bench', 7), sets('squat', 5), sets('pull', 3)]);
  });
});

describe('lightWeekSets', () => {
  it('starts from the sets on the days when a target asks for more, and adds no target that is on no day', () => {
    const usual = usualWeek(TARGETS_ABOVE_DAYS, DAYS);
    const light = lightWeekSets(usual, [], DB);

    expect(light).toEqual([sets('bench', 6), sets('squat', 4), sets('pull', 2)]);
    expect(totalOf(light)).toBeLessThanOrEqual(totalOf(usual));
    expect(light.map((entry) => entry.exerciseId)).not.toContain('fly');
  });

  it('trims each exercise to the bottom of the tiers the program plans, taking from the biggest first', () => {
    const light = lightWeekSets(TARGETS, [], DB);

    expect(light).toEqual([sets('bench', 6), sets('squat', 4), sets('pull', 2)]);
    expect(tierOf(light, 'chest')).toBe(3);
    expect(tierOf(light, 'quads')).toBe(2);
    expect(tierOf(light, 'lats')).toBe(1);
    expect(tierOf(light, 'triceps')).toBe(tierOf(TARGETS, 'triceps'));
  });

  it('keeps a group with 12 direct sets at tier 5, so trims none of them', () => {
    expect(lightWeekSets([sets('a', 12)], [], DB)).toEqual([sets('a', 12)]);
  });

  it('trims a group with 11 direct sets to 8, the bottom of tier 4', () => {
    expect(lightWeekSets([sets('a', 11)], [], DB)).toEqual([sets('a', 8)]);
  });

  it('never leaves any muscle group below its planned tier', () => {
    const targets = [target('press', 9), target('pushdown', 3), target('bench', 5), target('pull', 6)];
    const light = lightWeekSets(targets, [], DB);
    const planned = computeMuscleGroupTiers(targets, DB);
    const after = computeMuscleGroupTiers(light, DB);

    for (const group of planned) {
      expect(after.find((tier) => tier.muscleGroup === group.muscleGroup)!.currentTier).toBeGreaterThanOrEqual(group.currentTier);
    }
    // And it did cut something.
    expect(light.reduce((total, entry) => total + entry.weeklySets, 0)).toBeLessThan(23);
  });

  it('takes from the later exercise in program order on a tie', () => {
    expect(lightWeekSets([target('a', 4), target('b', 4), target('c', 1)], [], DB)).toEqual([
      sets('a', 4),
      sets('b', 3),
      sets('c', 1),
    ]);
  });

  it('takes nothing when every target sits at the bottom of its tier', () => {
    const targets = [target('bench', 6), target('squat', 4), target('pull', 2)];

    expect(lightWeekSets(targets, [], DB)).toEqual([sets('bench', 6), sets('squat', 4), sets('pull', 2)]);
  });

  it('counts the sets already logged this week towards the tiers and takes them off what remains', () => {
    expect(lightWeekSets(TARGETS, [sets('bench', 3)], DB)).toEqual([sets('bench', 3), sets('squat', 4), sets('pull', 2)]);
  });

  it('leaves nothing when the logged sets already cover every target', () => {
    const logged = [sets('bench', 7), sets('squat', 5), sets('pull', 3)];

    expect(lightWeekSets(TARGETS, logged, DB)).toEqual([sets('bench', 0), sets('squat', 0), sets('pull', 0)]);
  });

  it('counts logged sets of an exercise no longer in the program towards the tiers, but leaves it out of the light week', () => {
    // 6 logged sets of a chest fly keep chest at tier 4 with no bench at all;
    // triceps still needs 4 indirect sets from bench to stay at tier 3.
    const light = lightWeekSets(TARGETS, [sets('fly', 6)], DB);

    expect(light.map((entry) => entry.exerciseId)).toEqual(['bench', 'squat', 'pull']);
    expect(light[0]).toEqual(sets('bench', 4));
  });
});

describe('remainingSets', () => {
  it('takes this week’s logged sets off each target, never below 0', () => {
    expect(remainingSets(TARGETS, [sets('bench', 3), sets('pull', 5), sets('fly', 2)])).toEqual([
      sets('bench', 4),
      sets('squat', 5),
      sets('pull', 0),
    ]);
  });

  it('adds up an exercise logged in more than one workout', () => {
    expect(remainingSets(TARGETS, [sets('bench', 3), sets('bench', 2)])[0]).toEqual(sets('bench', 2));
  });

  it('rounds part sets up to a whole set', () => {
    expect(remainingSets([target('bench', 2.5)], [])).toEqual([sets('bench', 3)]);
  });
});

describe('loggedThisWeek', () => {
  // Thursday, December 10, 2026, at midday local time.
  const now = new Date(2026, 11, 10, 12);

  function finished(startedAt: Date, logged: [string, number][]): FinishedWorkout {
    return {
      dayNumber: 1,
      startedAt: startedAt.toISOString(),
      finishedAt: startedAt.toISOString(),
      exercises: logged.map(([exerciseId, count]) => ({
        exerciseId,
        name: exerciseId,
        plannedSets: 3,
        plannedReps: 10,
        plannedWeight: 100,
        sets: Array.from({ length: count }, () => ({ reps: 10, weight: 100 })),
      })),
    };
  }

  it('counts the sets of workouts that started since Monday at midnight, per exercise', () => {
    const workouts = [
      finished(new Date(2026, 11, 7, 0, 30), [['bench', 3], ['squat', 2]]),
      finished(new Date(2026, 11, 9, 18), [['bench', 2]]),
    ];

    expect(loggedThisWeek(workouts, now)).toEqual([sets('bench', 5), sets('squat', 2)]);
  });

  it('leaves out workouts from last week, even late on Sunday', () => {
    const workouts = [finished(new Date(2026, 11, 6, 23, 30), [['bench', 3]])];

    expect(loggedThisWeek(workouts, now)).toEqual([]);
  });
});

describe('maxSessions', () => {
  it('is one fewer than the training days, not counting empty days', () => {
    expect(maxSessions(DAYS)).toBe(2);
    expect(maxSessions([...DAYS, day()])).toBe(2);
  });

  it('is at least 1', () => {
    expect(maxSessions([day(['bench', 3])])).toBe(1);
    expect(maxSessions([])).toBe(1);
  });
});

describe('mostSessions', () => {
  it('is the most sessions the light week can fill, never more than maxSessions', () => {
    expect(mostSessions([sets('bench', 6), sets('squat', 4), sets('pull', 2)], DAYS)).toBe(2);
  });

  it('is fewer than maxSessions when what is left can only fill fewer', () => {
    // Only Pull-Up is left, and it is on one program day.
    expect(maxSessions(DAYS)).toBe(2);
    expect(mostSessions([sets('bench', 0), sets('squat', 0), sets('pull', 2)], DAYS)).toBe(1);
  });

  it('is at least 1', () => {
    expect(mostSessions([], DAYS)).toBe(1);
  });
});

describe('placeInSessions', () => {
  const light = [sets('bench', 6), sets('squat', 4), sets('pull', 2)];

  it('splits each exercise over as many sessions as it has days, into the session with the fewest sets', () => {
    expect(placeInSessions(light, DAYS, 2)).toEqual([day(['bench', 3], ['squat', 2], ['pull', 2]), day(['bench', 3], ['squat', 2])]);
  });

  it('puts everything in one session when asked for one', () => {
    expect(placeInSessions(light, DAYS, 1)).toEqual([day(['bench', 6], ['squat', 4], ['pull', 2])]);
  });

  it('splits unevenly with the bigger piece first, into the session with fewer sets', () => {
    const programDays = [day(['pull', 2], ['bench', 3]), day(['bench', 2])];

    // Pull-Up goes to session 1 first, so Bench's bigger piece goes to session 2.
    expect(placeInSessions([sets('pull', 2), sets('bench', 5)], programDays, 2)).toEqual([
      day(['pull', 2], ['bench', 2]),
      day(['bench', 3]),
    ]);
  });

  it('puts the sets of an exercise on no program day in one session', () => {
    expect(placeInSessions([sets('fly', 4)], DAYS, 2)).toEqual([day(['fly', 4])]);
  });

  it('never splits an exercise into more pieces than it has sets, and drops sessions left empty', () => {
    expect(placeInSessions([sets('bench', 1)], DAYS, 2)).toEqual([day(['bench', 1])]);
  });

  it('leaves out exercises with no sets', () => {
    expect(placeInSessions([sets('bench', 0), sets('pull', 2)], DAYS, 2)).toEqual([day(['pull', 2])]);
  });
});

describe('pushOptions', () => {
  it('gives each muscle group its tier, and says which can be pushed', () => {
    const options = pushOptions(TARGETS, DAYS, DB);
    const byGroup = new Map(options.map((option) => [option.muscleGroup, option]));

    expect(options.map((option) => option.muscleGroup)).toEqual([
      'chest',
      'upper_back',
      'lats',
      'shoulders',
      'glutes',
      'quads',
      'hamstrings',
      'biceps',
      'triceps',
      'core',
      'calves',
      'forearms',
    ]);
    expect(byGroup.get('chest')).toMatchObject({ tier: 3, status: 'pushable', exerciseId: 'bench' });
    expect(byGroup.get('lats')).toMatchObject({ tier: 1, status: 'pushable', exerciseId: 'pull' });
    // Worked only as a secondary muscle, or not at all.
    expect(byGroup.get('glutes')).toMatchObject({ tier: 2, status: 'no-exercise', exerciseId: null });
    expect(byGroup.get('calves')).toMatchObject({ tier: 0, status: 'no-exercise', exerciseId: null });
  });

  it('says a group already at tier 5 is at the top', () => {
    const options = pushOptions([target('squat', 12)], [day(['squat', 12])], DB);

    expect(options.find((option) => option.muscleGroup === 'quads')).toMatchObject({ tier: 5, status: 'top' });
  });

  it('picks the exercise with the most weekly sets, the first on a tie', () => {
    const days = [day(['a', 3], ['b', 4], ['c', 4])];

    expect(pushOptions([target('a', 3), target('b', 4), target('c', 4)], days, DB)[0]).toMatchObject({ exerciseId: 'b' });
  });

  it('ignores an exercise that is on no program day', () => {
    const options = pushOptions([target('bench', 7), target('fly', 9)], [day(['bench', 7])], DB);

    expect(options[0]).toMatchObject({ exerciseId: 'bench' });
    expect(pushOptions([target('fly', 3)], [day()], DB)[0]).toMatchObject({ status: 'no-exercise', exerciseId: null });
  });
});

describe('pushOptions and bigWeekExtraSets from the sets on the days', () => {
  it('measures tiers from the sets on the days, not the weekly targets', () => {
    const usual = usualWeek(TARGETS_ABOVE_DAYS, DAYS);
    const chest = pushOptions(usual, DAYS, DB)[0];

    // Bench Press 10 would put chest at tier 4; the days' 7 sets put it at tier 3.
    expect(chest).toMatchObject({ muscleGroup: 'chest', tier: 3, status: 'pushable', exerciseId: 'bench' });
    const extras = bigWeekExtraSets(usual, DAYS, ['chest'], DB);
    expect(extras).toEqual([sets('bench', 1)]);
    expect(tierOf(withExtraSets(usual, extras), 'chest')).toBe(4);
    expect(placeExtraSets(DAYS, extras)).toEqual([day(['bench', 4], ['squat', 3]), day(['pull', 3]), day(['bench', 4], ['squat', 2])]);
  });

  it('gives the extra sets to the exercise with the most sets on the days', () => {
    // A has the bigger weekly target, but B has more sets on the days.
    const days = [day(['a', 3], ['b', 4])];
    const usual = usualWeek([target('a', 6), target('b', 4)], days);

    expect(pushOptions(usual, days, DB)[0]).toMatchObject({ exerciseId: 'b' });
    expect(bigWeekExtraSets(usual, days, ['chest'], DB)).toEqual([sets('b', 1)]);
  });
});

describe('bigWeekExtraSets', () => {
  it('adds sets to each ticked group until it is one tier up', () => {
    const extras = bigWeekExtraSets(TARGETS, DAYS, ['chest', 'lats'], DB);

    expect(extras).toEqual([sets('bench', 1), sets('pull', 1)]);
    const pool = withExtraSets(TARGETS, extras);
    expect(tierOf(pool, 'chest')).toBe(4);
    expect(tierOf(pool, 'lats')).toBe(2);
  });

  it('pushes a group with 8 direct sets from tier 4 to tier 5, which needs 12', () => {
    expect(pushOptions([target('squat', 8)], [day(['squat', 8])], DB)[5]).toMatchObject({ muscleGroup: 'quads', tier: 4, status: 'pushable' });
    expect(bigWeekExtraSets([target('squat', 8)], [day(['squat', 8])], ['quads'], DB)).toEqual([sets('squat', 4)]);
  });

  it('pushes a group with no tier yet to tier 1', () => {
    expect(bigWeekExtraSets([target('bench', 1)], [day(['bench', 1])], ['chest'], DB)).toEqual([sets('bench', 1)]);
  });

  it('adds more than one set when the next tier needs it', () => {
    // Chest at 2 direct sets is tier 1; tier 2 needs 4.
    expect(bigWeekExtraSets([target('bench', 2)], [day(['bench', 2])], ['chest'], DB)).toEqual([sets('bench', 2)]);
  });

  it('puts the extra sets on the exercise with the most weekly sets', () => {
    const targets = [target('a', 3), target('b', 4)];

    expect(bigWeekExtraSets(targets, [day(['a', 3], ['b', 4])], ['chest'], DB)).toEqual([sets('b', 1)]);
  });

  it('counts the sets added for one group towards the next', () => {
    // Press works chest and triceps directly: pushing chest from tier 3 to 4
    // also lifts triceps from tier 3 to 4, so triceps needs nothing more.
    const targets = [target('press', 7)];
    const extras = bigWeekExtraSets(targets, [day(['press', 7])], ['chest', 'triceps'], DB);

    expect(extras).toEqual([sets('press', 1)]);
  });

  it('ignores groups that are at the top tier or have no exercise to push them', () => {
    expect(bigWeekExtraSets([target('squat', 12)], [day(['squat', 12])], ['quads', 'calves', 'glutes'], DB)).toEqual([]);
  });

  it('adds nothing when nothing is ticked', () => {
    expect(bigWeekExtraSets(TARGETS, DAYS, [], DB)).toEqual([]);
  });
});

describe('placeExtraSets', () => {
  it('puts each extra set on the day with that exercise and the fewest sets', () => {
    expect(placeExtraSets(DAYS, [sets('bench', 1), sets('pull', 1)])).toEqual([
      day(['bench', 4], ['squat', 3]),
      day(['pull', 4]),
      day(['bench', 4], ['squat', 2]),
    ]);
  });

  it('spreads several sets one at a time, the lowest day on a tie', () => {
    const days = [day(['bench', 3], ['squat', 2]), day(['bench', 2], ['pull', 2])];

    // Day 1 has 5 and Day 2 has 4: Day 2, then Day 1 on the tie at 5, then Day 2.
    expect(placeExtraSets(days, [sets('bench', 3)])).toEqual([day(['bench', 4], ['squat', 2]), day(['bench', 4], ['pull', 2])]);
  });

  it('adds no day and leaves an empty day empty', () => {
    const days = [day(['bench', 3]), day(), day(['bench', 3])];
    const placed = placeExtraSets(days, [sets('bench', 1)]);

    expect(placed).toHaveLength(3);
    expect(placed[1]).toEqual(day());
  });

  it('changes nothing for no extra sets', () => {
    expect(placeExtraSets(DAYS, [])).toEqual(DAYS);
  });
});

describe('usableProgram', () => {
  it('leaves out targets missing from the exercise database, and day entries not in the targets', () => {
    const program: Program = {
      exercises: [target('bench', 6), target('retired', 3), target('pull', 4)],
      days: [day(['bench', 3], ['retired', 3]), day(['pull', 4], ['squat', 2])],
      warmupExerciseIds: [],
      updatedAt: '2026-01-01T00:00:00.000Z',
    };
    const usable = usableProgram(program, new Map(DB.map((entry) => [entry.id, entry])));

    expect(usable.targets.map((entry) => entry.exerciseId)).toEqual(['bench', 'pull']);
    expect(usable.days).toEqual([day(['bench', 3]), day(['pull', 4])]);
  });
});

describe('weekStartOf, isWeekStart and isWeekOf', () => {
  it("writes this week's Monday as a local date", () => {
    expect(weekStartOf(new Date(2026, 11, 10, 12))).toBe('2026-12-07');
    expect(weekStartOf(new Date(2026, 11, 7, 0, 0))).toBe('2026-12-07');
    expect(weekStartOf(new Date(2026, 11, 13, 23, 59))).toBe('2026-12-07');
    expect(weekStartOf(new Date(2027, 0, 1, 9))).toBe('2026-12-28');
  });

  it('accepts only real dates written as YYYY-MM-DD', () => {
    expect(isWeekStart('2026-12-07')).toBe(true);
    expect(isWeekStart(new Date(2026, 11, 7).toISOString())).toBe(false);
    expect(isWeekStart('2026-12-7')).toBe(false);
    expect(isWeekStart('2026-02-30')).toBe(false);
    expect(isWeekStart('Monday')).toBe(false);
    expect(isWeekStart(20261207)).toBe(false);
  });

  it("matches a week only by its Monday's date", () => {
    expect(isWeekOf('2026-12-07', new Date(2026, 11, 10, 12))).toBe(true);
    expect(isWeekOf('2026-11-30', new Date(2026, 11, 10, 12))).toBe(false);
  });
});

describe('weekLine and savedWeekLine', () => {
  it('describes a light week by its sessions', () => {
    expect(weekLine({ kind: 'light', days: [day(['bench', 3]), day(['pull', 2])] })).toBe('Light week: 2 sessions');
    expect(weekLine({ kind: 'light', days: [day(['bench', 3])] })).toBe('Light week: 1 session');
    expect(savedWeekLine({ kind: 'light', days: [day(['bench', 3]), day(['pull', 2])] })).toBe('Using a light week, 2 sessions.');
  });

  it('describes a big week by its groups', () => {
    const week = { kind: 'big' as const, days: DAYS, pushedGroups: ['chest', 'upper_back'] };

    expect(weekLine(week)).toBe('Big week: Chest, Upper back');
    expect(savedWeekLine(week)).toBe('Using a big week for Chest, Upper back.');
  });
});
