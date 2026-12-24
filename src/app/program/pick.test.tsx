import { fireEvent, screen, waitFor, within } from '@testing-library/react-native';

import { deleteEverything } from '@/data/database';
import { calibration } from '@/testing/calibration';
import { address, goBack } from '@/testing/navigation';
import { press } from '@/testing/press';
import { EXERCISES, openProgram, program, savedProgram, target } from '@/testing/program';

jest.mock('@/data/exercises', () => ({
  loadExercises: () => jest.requireActual('@/testing/program').EXERCISES,
}));

/** Every exercise calibrated, so the picker lists them all to begin with. */
const calibrations = EXERCISES.map(({ id }) => calibration(id));

async function pick(id: string) {
  await waitFor(() => expect(screen.getByTestId(`exercise-card-${id}`)).toBeOnTheScreen());
  await fireEvent.press(screen.getByTestId(`exercise-card-${id}`));
}

async function listed() {
  await waitFor(() => expect(screen.getAllByTestId(/^exercise-card-/).length).toBeGreaterThan(0));
  return screen.getAllByTestId(/^exercise-card-/).map((card) => card.props.testID.replace('exercise-card-', ''));
}

describe('Pick an exercise (/program/pick)', () => {
  afterEach(deleteEverything);

  it('lists every exercise, marking the ones in the program', async () => {
    await openProgram(['/program', '/program/pick'], { calibrations, program: program([target('squat')]) });

    expect(await listed()).toEqual(['bench-press', 'squat', 'pull-up', 'jump-rope', 'calf-raise']);
    expect(within(screen.getByTestId('exercise-card-squat')).getByText('In program')).toBeOnTheScreen();
    expect(within(screen.getByTestId('exercise-card-bench-press')).queryByText('In program')).not.toBeOnTheScreen();
  });

  it('starts with only what works the muscle group it was opened for, direct ones first', async () => {
    await openProgram(['/program', '/program/pick?group=calves'], { calibrations });

    expect(await listed()).toEqual(['calf-raise', 'jump-rope']);
    expect(screen.getByRole('button', { name: 'Muscles' })).toHaveTextContent(/Calves/);
  });

  it('leaves out what works the muscle group but was never calibrated', async () => {
    await openProgram(['/program', '/program/pick?group=calves'], {
      calibrations: [calibration('bench-press'), calibration('jump-rope')],
    });

    expect(await listed()).toEqual(['jump-rope']);
  });

  it('adds an exercise that was never calibrated, and returns to the muscle group it started from', async () => {
    await openProgram(['/program', '/program/group/calves', '/program/pick?group=calves']);

    await fireEvent(screen.getByLabelText('Calibrated only'), 'valueChange', false);
    await pick('calf-raise');
    await press('Add to program');

    expect(address()).toBe('/program/group/calves');
    expect((await savedProgram())?.exercises).toHaveLength(1);
    await waitFor(() => expect(screen.getByText('Calf Raise')).toBeOnTheScreen());
  });

  it('opens the target an exercise already has, and returns to where it started once changed', async () => {
    await openProgram(['/program', '/program/pick'], {
      calibrations,
      program: program([target('squat', { weeklySets: 5 })]),
    });

    await pick('squat');
    expect(screen.getByTestId('weekly-sets')).toHaveTextContent('5');
    await press('One more set a week');
    await press('Save');

    expect(address()).toBe('/program');
    expect((await savedProgram())?.exercises).toEqual([target('squat', { weeklySets: 6 })]);
  });

  it('opens one target when an exercise is tapped twice', async () => {
    await openProgram(['/program', '/program/pick'], { calibrations });
    await listed();

    const card = screen.getByTestId('exercise-card-squat');
    await fireEvent.press(card);
    await fireEvent.press(card);
    await goBack();

    expect(address()).toBe('/program/pick');
  });

  it('opens only the first of two exercises tapped in a row, and can open another after going back', async () => {
    await openProgram(['/program', '/program/pick'], { calibrations });
    await listed();

    const second = screen.getByTestId('exercise-card-pull-up');
    await fireEvent.press(screen.getByTestId('exercise-card-squat'));
    await fireEvent.press(second);
    expect(address()).toBe('/program/exercise/squat?from=pick');
    await goBack();
    expect(address()).toBe('/program/pick');

    await pick('pull-up');
    expect(address()).toBe('/program/exercise/pull-up?from=pick');
  });

  it('keeps the search and filters after going back from a target, and starts fresh the next time it opens', async () => {
    await openProgram(['/program', '/program/pick']);
    await fireEvent.changeText(screen.getByLabelText('Search exercises'), 'squ');
    await fireEvent(screen.getByLabelText('Calibrated only'), 'valueChange', false);

    await pick('squat');
    await goBack();
    expect(screen.getByLabelText('Search exercises').props.value).toBe('squ');
    expect(screen.getByLabelText('Calibrated only').props.value).toBe(false);

    await goBack();
    await press('Exercises');
    await press('Add exercise');
    expect(screen.getByLabelText('Search exercises').props.value).toBe('');
    expect(screen.getByLabelText('Calibrated only').props.value).toBe(true);
  });

  it("leaves out what the gym can't do until My gym only is off, starting with it on each time", async () => {
    // Nothing ticked: only exercises that need no equipment, so not Squat.
    const gym = { equipment: [], updatedAt: '2026-12-11T00:00:00.000Z' };
    await openProgram(['/program', '/program/pick'], { calibrations, gym, program: program([target('squat')]) });

    expect(await listed()).toEqual(['calf-raise']);
    await fireEvent(screen.getByLabelText('My gym only'), 'valueChange', false);
    expect(await listed()).toContain('squat');

    await goBack();
    await press('Exercises');
    // It's still in the program, whatever the gym has.
    expect(screen.getByRole('button', { name: /^Squat/ })).toBeOnTheScreen();
    await press('Add exercise');
    await waitFor(() => expect(screen.getByLabelText('My gym only').props.value).toBe(true));
  });
});
