import { fireEvent, render, screen, within } from '@testing-library/react-native';

import { MuscleGroupDrillIn } from './MuscleGroupDrillIn';
import { MUSCLE_GROUPS } from './tiers';
import type { Exercise } from '@/data/exercises';
import type { ProgramExerciseTarget } from '@/data/programStorage';

function exercise(id: string, name: string, primaryMuscles: string[], secondaryMuscles: string[] = []): Exercise {
  return { id, name, primaryMuscles, secondaryMuscles, equipment: [] };
}

function target(exerciseId: string, weeklySets: number): ProgramExerciseTarget {
  return { exerciseId, weeklySets, reps: null, weight: null, restSeconds: 90 };
}

const benchPress = exercise('bench', 'Bench Press', ['chest'], ['triceps']);
const squat = exercise('squat', 'Squat', ['quads']);
const dip = exercise('dip', 'Dip', ['triceps'], ['chest']);

/** One exercise per muscle group, so every group can be given sets. */
const oneForEachGroup = MUSCLE_GROUPS.map((group) => exercise(`only-${group}`, `Only ${group}`, [group]));

async function renderDrillIn(pool: ProgramExerciseTarget[], exercises: Exercise[]) {
  await render(<MuscleGroupDrillIn visible onClose={() => {}} pool={pool} exercises={exercises} />);
}

/** The texts in a row, top to bottom. */
function rowTexts(muscleGroup: string) {
  return within(screen.getByTestId(`drill-in-row-${muscleGroup}`))
    .getAllByText(/./)
    .map((element) => element.props.children);
}

describe('MuscleGroupDrillIn', () => {
  it('shows nothing while closed', async () => {
    await render(<MuscleGroupDrillIn visible={false} onClose={() => {}} pool={[]} exercises={[]} />);

    expect(screen.queryAllByTestId(/^drill-in-row-/)).toHaveLength(0);
    expect(screen.queryByRole('button', { name: 'Done' })).not.toBeOnTheScreen();
  });

  it('counts the groups with no sets, then shows those groups first and the rest by tier', async () => {
    await renderDrillIn([target('bench', 6), target('squat', 2)], [benchPress, squat]);

    expect(screen.getByText('9 muscle groups have no sets yet.')).toBeOnTheScreen();
    expect(screen.getAllByTestId(/^drill-in-row-/).map((row) => row.props.testID)).toEqual([
      'drill-in-row-biceps',
      'drill-in-row-calves',
      'drill-in-row-core',
      'drill-in-row-forearms',
      'drill-in-row-glutes',
      'drill-in-row-hamstrings',
      'drill-in-row-lats',
      'drill-in-row-shoulders',
      'drill-in-row-upper_back',
      'drill-in-row-quads',
      'drill-in-row-triceps',
      'drill-in-row-chest',
    ]);
  });

  it('shows a group with direct and indirect sets: its tier, both kinds of sets, what the next tier needs, and where the sets come from', async () => {
    await renderDrillIn([target('dip', 4), target('bench', 3)], [benchPress, dip]);

    expect(rowTexts('chest')).toEqual([
      'Chest',
      'Tier 4',
      '6 effective sets · 3 direct + 4 indirect',
      '2 more effective sets to reach tier 5',
      'Bench Press · 3 sets/wk',
      'Dip · 4 sets/wk · indirect',
    ]);
    expect(screen.getByTestId('drill-in-bar-chest')).toBeOnTheScreen();
  });

  it('shows part sets from discounted indirect sets with their decimals', async () => {
    await renderDrillIn([target('bench', 6)], [benchPress]);

    expect(rowTexts('triceps')).toEqual([
      'Triceps',
      'Tier 3',
      '4.5 effective sets · 0 direct + 6 indirect',
      '1.5 more effective sets to reach tier 4',
      'Bench Press · 6 sets/wk · indirect',
    ]);
  });

  it('says a group at tier 5 is at the top tier instead of what the next tier needs', async () => {
    await renderDrillIn([target('squat', 12)], [squat]);

    expect(rowTexts('quads')).toEqual(['Quads', 'Tier 5', '12 effective sets', 'Top tier', 'Squat · 12 sets/wk']);
    expect(within(screen.getByTestId('drill-in-row-quads')).queryByText(/to reach/)).not.toBeOnTheScreen();
  });

  it('says how many more effective sets fill tier 5 while its bar is not full yet', async () => {
    // 8 direct sets clear tier 4's threshold of 8, landing in tier 5 at 8 of 12.
    await renderDrillIn([target('squat', 8)], [squat]);

    expect(rowTexts('quads')).toEqual(['Quads', 'Tier 5', '8 effective sets', '4 more effective sets to fill tier 5', 'Squat · 8 sets/wk']);
  });

  it('rounds every number to two decimals, weekly sets included', async () => {
    const pressA = exercise('press-a', 'Press A', ['chest']);
    const pressB = exercise('press-b', 'Press B', ['chest']);
    const row = exercise('row', 'Row', ['upper_back'], ['chest']);

    // Every figure here, weekly sets included, has more than two decimals
    // before rounding: 0.123 + 0.2 direct, 1.006 indirect.
    await renderDrillIn([target('press-a', 0.123), target('press-b', 0.2), target('row', 1.006)], [pressA, pressB, row]);

    expect(rowTexts('chest')).toEqual([
      'Chest',
      'Tier 1',
      '1.33 effective sets · 0.32 direct + 1.01 indirect',
      '0.67 more effective sets to reach tier 2',
      'Press B · 0.2 sets/wk',
      'Press A · 0.12 sets/wk',
      'Row · 1.01 sets/wk · indirect',
    ]);
  });

  it('picks "set" or "sets" by the number as shown, after rounding', async () => {
    const pressA = exercise('press-a', 'Press A', ['chest']);
    const pressB = exercise('press-b', 'Press B', ['chest']);
    const pressC = exercise('press-c', 'Press C', ['chest']);

    // 0.2 + 0.7 + 0.1 adds up to 0.9999999999999999 in floating point, shown as 1.
    await renderDrillIn(
      [target('press-a', 0.2), target('press-b', 0.7), target('press-c', 0.1)],
      [pressA, pressB, pressC]
    );

    expect(rowTexts('chest').slice(2, 4)).toEqual(['1 effective set', '1 more effective set to reach tier 2']);
  });

  it('says when nothing in the program works a group', async () => {
    await renderDrillIn([target('bench', 6)], [benchPress]);

    expect(rowTexts('calves')).toEqual([
      'Calves',
      'Tier 1',
      '0 effective sets',
      '2 more effective sets to reach tier 2',
      'Nothing in your program works this yet.',
    ]);
  });

  it('uses the singular for exactly one effective set and one set still needed', async () => {
    await renderDrillIn([target('squat', 1)], [squat]);

    expect(rowTexts('quads')).toEqual(['Quads', 'Tier 1', '1 effective set', '1 more effective set to reach tier 2', 'Squat · 1 sets/wk']);
  });

  it('says when exactly one muscle group has no sets', async () => {
    const pool = MUSCLE_GROUPS.filter((group) => group !== 'calves').map((group) => target(`only-${group}`, 2));

    await renderDrillIn(pool, oneForEachGroup);

    expect(screen.getByText('1 muscle group has no sets yet.')).toBeOnTheScreen();
  });

  it('says when every muscle group has some sets', async () => {
    const pool = MUSCLE_GROUPS.map((group) => target(`only-${group}`, 2));

    await renderDrillIn(pool, oneForEachGroup);

    expect(screen.getByText('Every muscle group has some sets.')).toBeOnTheScreen();
  });

  it('calls onClose when Done is tapped', async () => {
    const onClose = jest.fn();
    await render(<MuscleGroupDrillIn visible onClose={onClose} pool={[]} exercises={[]} />);

    await fireEvent.press(screen.getByRole('button', { name: 'Done' }));

    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
