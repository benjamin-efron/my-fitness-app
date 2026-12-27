import { screen, within } from '@testing-library/react-native';

import { deleteEverything } from '@/data/database';
import { barMotion, STAYS_STILL } from '@/testing/barMotion';
import { address, goBack } from '@/testing/navigation';
import { press } from '@/testing/press';
import { openProgram, program, target } from '@/testing/program';

jest.mock('@/data/exercises', () => ({
  loadExercises: () => jest.requireActual('@/testing/program').EXERCISES,
}));

const chestProgram = program([
  target('pull-up', { weeklySets: 4 }),
  target('bench-press', { weeklySets: 6 }),
  target('squat'),
]);

describe('A muscle group (/program/group/[group])', () => {
  afterEach(deleteEverything);

  it('shows its tier, what that gives, its sets, and how close the next tier is', async () => {
    await openProgram(['/program', '/program/group/chest'], { program: chestProgram });

    // 6 direct and 4 indirect is 9 effective sets at tier 4, and 8 at tier 5, which needs 12.
    expect(screen.getByText('Tier 4 · Build')).toBeOnTheScreen();
    expect(screen.getByText('A better chance of slow growth.')).toBeOnTheScreen();
    expect(screen.getByText('8 of 12 effective sets toward Grow')).toBeOnTheScreen();
    expect(screen.getByText('6 direct + 4 indirect sets')).toBeOnTheScreen();
    expect(within(screen.getByTestId('group-bar-chest')).getAllByTestId(/^group-solid-/)).toHaveLength(4);
  });

  it('keeps its bars still', async () => {
    await openProgram(['/program', '/program/group/chest'], { program: chestProgram });

    const parts = barMotion(/^group-(solid|added)-/);
    expect(parts).toEqual(parts.map(() => STAYS_STILL));
  });

  it('lists the exercises that work it directly and indirectly, and no others', async () => {
    await openProgram(['/program', '/program/group/chest'], { program: chestProgram });

    expect(within(screen.getByTestId('works-direct')).getByRole('button', { name: /^Bench Press.*6 sets/ })).toBeOnTheScreen();
    expect(within(screen.getByTestId('works-indirect')).getByRole('button', { name: /^Pull-Up.*4 sets/ })).toBeOnTheScreen();
    expect(screen.queryByText('Squat')).not.toBeOnTheScreen();
  });

  it('says when nothing works it yet', async () => {
    await openProgram(['/program', '/program/group/calves'], { program: chestProgram });

    expect(screen.getByText('No tier yet')).toBeOnTheScreen();
    expect(screen.getByText('Nothing in your program works this yet.')).toBeOnTheScreen();
    expect(screen.queryByTestId('works-direct')).not.toBeOnTheScreen();
    expect(screen.queryByTestId('works-indirect')).not.toBeOnTheScreen();
  });

  it("opens an exercise's target, and shows the change after saving it", async () => {
    await openProgram(['/program', '/program/group/chest'], { program: chestProgram });

    await press(/^Pull-Up/);
    expect(address()).toBe('/program/exercise/pull-up');
    await press('One less set a week');
    await press('Save');

    expect(screen.getByRole('button', { name: /^Pull-Up.*3 sets/ })).toBeOnTheScreen();
  });

  it('adds another exercise for this group', async () => {
    await openProgram(['/program', '/program/group/calves'], { program: chestProgram });

    await press('Add an exercise');

    expect(address()).toBe('/program/pick?group=calves');
    await goBack();
    expect(address()).toBe('/program/group/calves');
  });
});
