import { act, fireEvent, screen, waitFor, within } from '@testing-library/react-native';

import { deleteEverything } from '@/data/database';
import { barMotion, STAYS_STILL } from '@/testing/barMotion';
import { calibration } from '@/testing/calibration';
import { holdNext, makeOutdated, runSql } from '@/testing/database';
import { address, goBack, openOnTop } from '@/testing/navigation';
import { press } from '@/testing/press';
import { openProgram, program, savedProgram, target } from '@/testing/program';
import { saveData } from '@/testing/savedData';

jest.mock('@/data/exercises', () => ({
  loadExercises: () => jest.requireActual('@/testing/program').EXERCISES,
}));

function onDays(...days: Record<string, number>[]) {
  return days.map((day) => ({ exercises: Object.entries(day).map(([exerciseId, sets]) => ({ exerciseId, sets })) }));
}

const bench6 = target('bench-press', { weeklySets: 6 });
const squat4 = target('squat', { weeklySets: 4 });

afterEach(deleteEverything);

describe('Program (/program)', () => {
  it('opens on the exercises, with the muscle groups and then the days after them', async () => {
    await openProgram(['/program']);

    expect(screen.getAllByRole('button').slice(0, 3).map((tab) => within(tab).getByText(/./).props.children)).toEqual([
      'Exercises',
      'Muscle groups',
      'Days',
    ]);
    expect(screen.getByRole('button', { name: 'Exercises' })).toBeSelected();
    expect(screen.getByRole('button', { name: 'Days' })).not.toBeSelected();
  });

  it('opens on the days when the link says so', async () => {
    await openProgram(['/program?tab=days'], { program: program([squat4]) });

    expect(screen.getByRole('button', { name: 'Days' })).toBeSelected();
    expect(screen.getByRole('button', { name: 'Day 1' })).toBeOnTheScreen();
  });

  it('returns to the tab it was on, showing the change', async () => {
    await openProgram(['/program'], { program: program([bench6]) });
    await press('Exercises');

    await press(/^Bench Press/);
    await press('One more set a week');
    await press('Save');

    expect(address()).toBe('/program');
    expect(screen.getByRole('button', { name: 'Exercises' })).toBeSelected();
    expect(screen.getByRole('button', { name: /^Bench Press.*7 sets a week/ })).toBeOnTheScreen();
  });

  it("changes nothing until the program has been read, so a slow read can't be replaced", async () => {
    await openProgram(['/program?tab=days'], { program: program([squat4]) });
    await openOnTop('/program/warmups');

    const saved = program([bench6, squat4]);
    await saveData({ program: saved });

    const reading = holdNext('getAllAsync');
    await goBack();
    await press('One more set of Squat on Day 1');

    await act(async () => reading.release());
    await waitFor(() => expect(screen.getByTestId('day-row-bench-press')).toBeOnTheScreen());
    expect(await savedProgram()).toEqual(saved);
  });

  it("starts empty when the saved program can't be read", async () => {
    await saveData({ program: program([bench6]) });
    await runSql("UPDATE program_exercise SET weekly_sets = 'many'");
    await openProgram(['/program']);

    expect(screen.getByText('No exercises yet.')).toBeOnTheScreen();
  });

  it('opens with no exercises when the program is from an older version', async () => {
    await saveData({ program: program([bench6]) });
    await makeOutdated('program_exercise', 'weekly_sets');
    await openProgram(['/program']);

    expect(screen.getByText('No exercises yet.')).toBeOnTheScreen();
  });
});

describe('Muscle groups tab', () => {
  function groups() {
    return screen.getAllByTestId(/^group-row-/).map((row) => row.props.testID.replace('group-row-', ''));
  }

  it('lists every group, starting with the ones that need sets', async () => {
    await openProgram(['/program'], { program: program([bench6]) });
    await press('Muscle groups');

    const listed = groups();
    expect(listed).toHaveLength(12);
    expect(listed.indexOf('calves')).toBeLessThan(listed.indexOf('chest'));
    // Triceps has 6 indirect sets, which is tier 2, and chest 6 direct, which is tier 3.
    expect(listed.slice(-2)).toEqual(['triceps', 'chest']);
    expect(within(screen.getByTestId('needs-sets')).getAllByTestId(/^group-row-/)).toHaveLength(10);
  });

  it('shows each tier with its direct and indirect sets', async () => {
    await openProgram(['/program'], { program: program([bench6, target('pull-up', { weeklySets: 4 })]) });
    await press('Muscle groups');

    const chest = within(screen.getByTestId('group-row-chest'));
    expect(chest.getByText('Tier 4 · Build')).toBeOnTheScreen();
    expect(chest.getByText('6 direct + 4 indirect sets')).toBeOnTheScreen();
    expect(chest.getAllByTestId(/^group-solid-/)).toHaveLength(4);
    expect(within(screen.getByTestId('group-row-calves')).getByText('No sets yet')).toBeOnTheScreen();
  });

  it('keeps its bars still', async () => {
    await openProgram(['/program'], { program: program([bench6]) });
    await press('Muscle groups');

    const parts = barMotion(/^group-(solid|added)-/);
    expect(parts).toEqual(parts.map(() => STAYS_STILL));
  });

  it('explains all five tiers', async () => {
    await openProgram(['/program'], { program: program([bench6]) });
    await press('Muscle groups');
    await press('About tiers');

    const explained = [
      ['Health', 'Tier 1 · 2 sets', 'Most of the long-term health benefit of strength training.'],
      ['Maintain', 'Tier 2 · 4 sets', 'Keeps the muscle and strength you have.'],
      ['Baseline', 'Tier 3 · 6 sets', 'Holds your fitness, with perhaps very slow growth. A good place for most groups, most weeks.'],
      ['Build', 'Tier 4 · 8 sets', 'A better chance of slow growth.'],
      ['Grow', 'Tier 5 · 12 sets', 'Reliable growth over 6 to 12 months or more.'],
    ];
    explained.forEach((texts, index) => {
      const tier = within(screen.getByTestId(`tier-explained-${index + 1}`));
      texts.forEach((text) => expect(tier.getByText(text)).toBeOnTheScreen());
    });
  });

  it('needs sets everywhere with no program, and can start one from any group', async () => {
    await openProgram(['/program']);
    await press('Muscle groups');

    expect(within(screen.getByTestId('needs-sets')).getAllByTestId(/^group-row-/)).toHaveLength(12);

    await press(/^Calves/);
    expect(address()).toBe('/program/group/calves');
  });
});

describe('Exercises tab', () => {
  it('lists each exercise with its target, showing blank reps and weight as not set', async () => {
    const saved = program([
      target('bench-press', { weeklySets: 6, reps: 8, weight: 135, restSeconds: 120 }),
      target('squat', { weeklySets: 1, reps: null, weight: null }),
    ]);
    await openProgram(['/program'], { program: saved });
    await press('Exercises');

    expect(screen.getByText('6 sets a week · 8 reps · 135 lbs · 120s rest')).toBeOnTheScreen();
    expect(screen.getByText('1 set a week · — reps · — lbs · 90s rest')).toBeOnTheScreen();
  });

  it("marks only the exercises whose days don't add up, once the week is split", async () => {
    await openProgram(['/program'], { program: program([bench6, squat4], { days: onDays({ 'bench-press': 3, squat: 4 }) }) });
    await press('Exercises');

    expect(screen.getByRole('button', { name: /^Bench Press.*3 of 6 weekly sets placed · 3 left to place/ })).toBeOnTheScreen();
    expect(screen.getAllByText(/weekly sets placed/)).toHaveLength(1);
  });

  it('marks nothing while the week is not split', async () => {
    await openProgram(['/program'], { program: program([bench6, squat4], { days: onDays({}, {}) }) });
    await press('Exercises');

    expect(screen.queryByText(/weekly sets placed/)).not.toBeOnTheScreen();
  });

  it("leaves out exercises that aren't in the app, and doesn't count them as splitting the week", async () => {
    await openProgram(['/program'], {
      program: program([bench6, target('gone')], { days: onDays({ gone: 4 }) }),
    });
    await press('Exercises');

    expect(screen.getAllByTestId(/^program-exercise-row-/)).toHaveLength(1);
    expect(screen.queryByText(/weekly sets placed/)).not.toBeOnTheScreen();
  });

  it('leads to adding an exercise and to the warmup', async () => {
    await openProgram(['/program']);
    await press('Exercises');
    expect(screen.getByText('No exercises yet.')).toBeOnTheScreen();
    expect(screen.getByText('None chosen')).toBeOnTheScreen();

    await press('Add exercise');
    expect(address()).toBe('/program/pick');
    await goBack();
    await press(/^Warmup/);
    expect(address()).toBe('/program/warmups');
  });

  it('shows only the chosen warmups', async () => {
    await openProgram(['/program'], { program: program([], { warmupExerciseIds: ['cat_cow'] }) });
    await press('Exercises');

    expect(screen.getByText('Cat-Cow')).toBeOnTheScreen();
    expect(screen.queryByText(/Arm Circles/)).not.toBeOnTheScreen();
  });
});

describe('Days tab', () => {
  async function openDays(days: Record<string, number>[] = [], data: Record<string, unknown> = {}) {
    await openProgram(['/program?tab=days'], {
      program: program([bench6, squat4], { days: onDays(...days), warmupExerciseIds: ['arm_circles'] }),
      ...data,
    });
  }

  it('starts a program that was never split with three empty days, and saves nothing for looking', async () => {
    await openDays();

    expect(screen.getByRole('button', { name: 'Day 3' })).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Day 4' })).not.toBeOnTheScreen();
    expect(screen.getByTestId('day-summary-headline')).toHaveTextContent('0 sets · 0 min');
    expect(screen.getByTestId('day-status-bench-press')).toHaveTextContent('0 of 6 weekly sets placed · 6 left to place');
    expect((await savedProgram())?.days).toEqual([]);
  });

  it('shows the days as they were left', async () => {
    await openDays([{ 'bench-press': 3 }, { 'bench-press': 3 }]);

    expect(screen.queryByRole('button', { name: 'Day 3' })).not.toBeOnTheScreen();
    expect(screen.getByTestId('day-sets-bench-press')).toHaveTextContent('3');
    expect(screen.getByTestId('day-status-bench-press')).toHaveTextContent(/^6 of 6 weekly sets placed$/);
    expect(screen.queryByText(/Make weekly target/)).not.toBeOnTheScreen();
  });

  it('saves each set as it is placed, on the day chosen, leaving the rest of the program alone', async () => {
    await openDays();

    await press('One more set of Bench Press on Day 1', 2);
    expect((await savedProgram())?.days).toEqual(onDays({ 'bench-press': 2 }, {}, {}));

    await press('Day 2');
    expect(screen.getByTestId('day-sets-bench-press')).toHaveTextContent('0');
    expect(screen.getByRole('button', { name: 'One less set of Bench Press on Day 2' })).toBeDisabled();
    await press('One more set of Bench Press on Day 2');

    expect(screen.getByTestId('day-status-bench-press')).toHaveTextContent('3 of 6 weekly sets placed · 3 left to place');
    expect(await savedProgram()).toMatchObject({
      exercises: [bench6, squat4],
      days: onDays({ 'bench-press': 2 }, { 'bench-press': 1 }, {}),
      warmupExerciseIds: ['arm_circles'],
    });

    await press('One less set of Bench Press on Day 2');
    await press('Day 1');
    expect(screen.getByTestId('day-sets-bench-press')).toHaveTextContent('2');
    expect((await savedProgram())?.days).toEqual(onDays({ 'bench-press': 2 }, {}, {}));
  });

  it('keeps the chosen day while looking at another tab', async () => {
    await openDays([{ squat: 2 }, { squat: 2 }]);
    await press('Day 2');

    await press('Exercises');
    await press('Days');

    expect(screen.getByRole('button', { name: 'Day 2' })).toBeSelected();
  });

  it('shows how much work the day is', async () => {
    await openDays([{ 'bench-press': 4 }], { calibrations: [calibration('bench-press', { repsCompleted: 12, effort: 4 })] });

    await waitFor(() => expect(screen.getByTestId('day-enjoyment')).toHaveTextContent('👍 ×1'));
    // 40 s for 12 reps to failure, scaled to 10 reps: 4 × (33 s + 90 s rest) = 493 s.
    expect(screen.getByTestId('day-summary-headline')).toHaveTextContent('4 sets · about 10 min');
    expect(screen.getByTestId('day-muscle-chest')).toHaveTextContent('Chest 4');
    expect(screen.getByTestId('day-muscle-triceps')).toHaveTextContent('Triceps 4 indirect');
    expect(screen.queryByText(/rough guess/)).not.toBeOnTheScreen();

    await press('One more set of Squat on Day 1');

    expect(screen.getByTestId('day-summary-headline')).toHaveTextContent(/^5 sets/);
    expect(screen.getByTestId('day-enjoyment')).toHaveTextContent('👍 ×1 · not calibrated ×1');
    expect(screen.getByTestId('day-enjoyment')).toHaveProp('accessibilityLabel', 'thumbs up: 1, not calibrated: 1');
    expect(screen.getByText('Time is a rough guess for Squat.')).toBeOnTheScreen();
  });

  it('can make the weekly target match the days', async () => {
    await openDays([{ squat: 4 }]);

    await press('One more set of Squat on Day 1');
    expect(screen.getByTestId('day-status-squat')).toHaveTextContent('5 of 4 weekly sets placed · 1 over');
    await press("Make Squat's weekly target 5");

    expect(screen.getByTestId('day-status-squat')).toHaveTextContent(/^5 of 5 weekly sets placed$/);
    expect((await savedProgram())?.exercises).toEqual([bench6, { ...squat4, weeklySets: 5 }]);
  });

  it('offers no way to match a target of nothing', async () => {
    await openDays();

    expect(screen.queryByText(/Make weekly target/)).not.toBeOnTheScreen();
  });

  it('adds a day and moves to it, up to seven', async () => {
    await openDays([{ squat: 4 }]);

    await press('Add day');
    expect(screen.getByRole('button', { name: 'Day 2' })).toBeSelected();
    expect(screen.getByText('Sets on Day 2')).toBeOnTheScreen();
    expect((await savedProgram())?.days).toEqual(onDays({ squat: 4 }, {}));

    await press('Add day', 5);
    expect(screen.getByRole('button', { name: 'Day 7' })).toBeSelected();
    expect(screen.queryByRole('button', { name: 'Add day' })).not.toBeOnTheScreen();
  });

  it('keeps a day added before any sets are placed', async () => {
    await openDays();
    await press('Add day');

    await goBack();
    await openOnTop('/program?tab=days');

    expect(screen.getByRole('button', { name: 'Day 4' })).toBeOnTheScreen();
  });

  it('removes a day with its sets, moving later days up, and never the only one', async () => {
    await openDays([{ squat: 1 }, { squat: 2 }, { squat: 3 }]);

    await press('Day 2');
    await press('Remove Day 2');

    expect((await savedProgram())?.days).toEqual(onDays({ squat: 1 }, { squat: 3 }));
    expect(screen.getByRole('button', { name: 'Day 1' })).toBeSelected();
    expect(screen.getByTestId('day-status-squat')).toHaveTextContent(/^4 of 4 weekly sets placed$/);

    await act(async () => jest.advanceTimersByTime(1000));
    await press('Remove Day 1');
    expect(screen.queryByRole('button', { name: /^Remove Day/ })).not.toBeOnTheScreen();
  });

  it('asks for exercises first when there are none', async () => {
    await openProgram(['/program?tab=days']);

    expect(
      screen.getByText('Add exercises to your program first, then split their weekly sets into days.')
    ).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Day 1' })).not.toBeOnTheScreen();
  });
});

describe('Undo', () => {
  const split = program([bench6, squat4], {
    days: onDays({ 'bench-press': 3, squat: 4 }, { 'bench-press': 3 }),
    warmupExerciseIds: ['cat_cow'],
  });

  async function removeBench() {
    await press(/^Bench Press/);
    await press('Remove from program');
    expect(screen.getByText('Removed Bench Press')).toBeOnTheScreen();
  }

  async function expectAsBefore() {
    expect(await savedProgram()).toEqual({ ...split, updatedAt: expect.any(String) });
    expect(screen.queryByRole('button', { name: 'Undo' })).not.toBeOnTheScreen();
  }

  it('puts a removed exercise back in its place, with its target and days', async () => {
    await openProgram(['/program'], { program: split });
    await press('Exercises');
    await removeBench();
    expect(screen.queryByRole('button', { name: /^Bench Press/ })).not.toBeOnTheScreen();

    await press('Undo');

    expect(screen.getAllByTestId(/^program-exercise-row-/)[0]).toHaveTextContent(/^Bench Press/);
    await expectAsBefore();
  });

  it('is offered on the muscle group the exercise was removed from', async () => {
    await openProgram(['/program', '/program/group/chest'], { program: split });
    await removeBench();
    expect(address()).toBe('/program/group/chest');

    await press('Undo');

    expect(screen.getByRole('button', { name: /^Bench Press/ })).toBeOnTheScreen();
    await expectAsBefore();
  });

  it('puts a removed day back with its sets', async () => {
    await openProgram(['/program?tab=days'], { program: split });
    await press('Remove Day 1');
    expect(screen.getByText('Removed Day 1')).toBeOnTheScreen();

    await press('Undo');

    expect(screen.getByTestId('day-sets-squat')).toHaveTextContent('4');
    await expectAsBefore();
  });

  it('removes one day when Remove day is tapped twice by accident', async () => {
    await openProgram(['/program?tab=days'], {
      program: program([squat4], { days: onDays({ squat: 1 }, { squat: 2 }, { squat: 3 }) }),
    });
    await press('Day 3');

    await press('Remove Day 3');
    await press('Remove Day 2');
    expect((await savedProgram())?.days).toEqual(onDays({ squat: 1 }, { squat: 2 }));
    await press('Undo');

    expect((await savedProgram())?.days).toEqual(onDays({ squat: 1 }, { squat: 2 }, { squat: 3 }));
  });

  it('is offered after removing an exercise found in the picker', async () => {
    await openProgram(['/program', '/program/group/chest', '/program/pick?group=chest'], {
      calibrations: [calibration('bench-press')],
      program: split,
    });
    await waitFor(() => expect(screen.getByTestId('exercise-card-bench-press')).toBeOnTheScreen());
    await fireEvent.press(screen.getByTestId('exercise-card-bench-press'));
    await press('Remove from program');
    expect(address()).toBe('/program/group/chest');

    await press('Undo');

    await expectAsBefore();
  });

  it('is no longer offered after another change', async () => {
    await openProgram(['/program?tab=days'], { program: split });
    await press('Remove Day 1');

    await press('One more set of Squat on Day 1');

    expect(screen.queryByRole('button', { name: 'Undo' })).not.toBeOnTheScreen();
  });

  it('is no longer offered after leaving', async () => {
    await openProgram(['/program'], { program: split });
    await press('Exercises');
    await removeBench();

    await press(/^Squat/);
    await goBack();

    expect(screen.queryByRole('button', { name: 'Undo' })).not.toBeOnTheScreen();
  });
});
