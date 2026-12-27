import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react-native';

import { ExercisePicker } from './ExercisePicker';
import type { CalibrationResult } from '@/data/calibrationStorage';
import { deleteEverything } from '@/data/database';
import { holdNext, runSql } from '@/testing/database';
import { press } from '@/testing/press';
import { saveData } from '@/testing/savedData';

jest.mock('@/data/exercises', () => ({
  loadExercises: () => [
    {
      id: 'calibrated-exercise',
      name: 'Calibrated Exercise',
      primaryMuscles: ['chest'],
      secondaryMuscles: [],
      equipment: ['barbell'],
    },
    {
      id: 'uncalibrated-exercise',
      name: 'Uncalibrated Exercise',
      primaryMuscles: ['upper_back'],
      // More muscles than the first exercise, so a muscle-count sort
      // would move it to the top; the picker keeps database order.
      secondaryMuscles: ['biceps'],
      equipment: ['smith_machine'],
    },
  ],
}));

const calibration: CalibrationResult = {
  exerciseId: 'calibrated-exercise',
  repsCompleted: 8,
  weightUsed: 50,
  time: { kind: 'approximate', bucket: 'short' },
  effort: 3,
  notes: '',
  calibratedAt: '2026-12-01T00:00:00.000Z',
};

/**
 * Renders the picker and waits for the async calibration-status effect
 * to settle ('calibrated-exercise' always is),
 * so every test observes the same settled state rather than racing it.
 */
async function renderSettledPicker(
  onSelect: (exercise: unknown) => void = jest.fn(),
  { inProgramIds }: { inProgramIds?: ReadonlySet<string> } = {}
) {
  await render(<ExercisePicker onSelect={onSelect} inProgramIds={inProgramIds} />);

  await waitFor(() => {
    expect(
      within(screen.getByTestId('exercise-card-calibrated-exercise')).getByText('8 reps at 50 lbs 😐')
    ).toBeOnTheScreen();
  });
}

async function setCalibratedOnly(on: boolean) {
  await fireEvent(screen.getByLabelText('Calibrated only'), 'valueChange', on);
}

const NO_CALIBRATED_MATCH = 'No calibrated exercise matches. Turn off “Calibrated only” to see the others.';

describe('ExercisePicker', () => {
  beforeEach(() => saveData({ calibrations: [calibration] }));

  afterEach(async () => {
    jest.restoreAllMocks();
    await deleteEverything();
  });

  it('lists every exercise when one saved calibration is damaged, marking only the readable one', async () => {
    await saveData({ calibrations: [{ ...calibration, exerciseId: 'uncalibrated-exercise' }] });
    await runSql("UPDATE calibration SET notes = x'00' WHERE exercise_id = 'uncalibrated-exercise'");
    await renderSettledPicker();
    await setCalibratedOnly(false);

    expect(screen.getByText('Uncalibrated Exercise')).toBeOnTheScreen();
    expect(
      within(screen.getByTestId('exercise-card-uncalibrated-exercise')).queryByText(/reps/)
    ).not.toBeOnTheScreen();
  });

  it('starts with "Calibrated only" on, listing only the calibrated exercise', async () => {
    await renderSettledPicker();

    expect(screen.getByLabelText('Calibrated only').props.value).toBe(true);
    expect(screen.getByText('Calibrated Exercise')).toBeOnTheScreen();
    expect(screen.queryByText('Uncalibrated Exercise')).not.toBeOnTheScreen();
    expect(screen.queryByLabelText('My gym only')).not.toBeOnTheScreen();
  });

  it('lists every exercise in database order once "Calibrated only" is turned off', async () => {
    await renderSettledPicker();

    await setCalibratedOnly(false);

    const cardIds = screen.getAllByTestId(/^exercise-card-/).map((card) => card.props.testID);
    expect(cardIds).toEqual(['exercise-card-calibrated-exercise', 'exercise-card-uncalibrated-exercise']);
  });

  it('hides the uncalibrated exercise again when "Calibrated only" is turned back on', async () => {
    await renderSettledPicker();

    await setCalibratedOnly(false);
    await setCalibratedOnly(true);

    expect(screen.getByText('Calibrated Exercise')).toBeOnTheScreen();
    expect(screen.queryByText('Uncalibrated Exercise')).not.toBeOnTheScreen();
  });

  it('says why nothing is listed when nothing is calibrated, until "Calibrated only" is turned off', async () => {
    await deleteEverything();
    await render(<ExercisePicker onSelect={jest.fn()} />);

    await waitFor(() => expect(screen.getByText(NO_CALIBRATED_MATCH)).toBeOnTheScreen());
    expect(screen.queryByTestId(/^exercise-card-/)).not.toBeOnTheScreen();

    await setCalibratedOnly(false);

    expect(screen.queryByText(NO_CALIBRATED_MATCH)).not.toBeOnTheScreen();
    expect(screen.getByText('Calibrated Exercise')).toBeOnTheScreen();
    expect(screen.getByText('Uncalibrated Exercise')).toBeOnTheScreen();
  });

  it('says why nothing is listed when only an uncalibrated exercise works the chosen muscle group', async () => {
    await renderSettledPicker();
    expect(screen.queryByText(NO_CALIBRATED_MATCH)).not.toBeOnTheScreen();

    await press('Muscles');
    await fireEvent.press(screen.getByLabelText('Filter by Upper back'));

    expect(screen.getByText(NO_CALIBRATED_MATCH)).toBeOnTheScreen();
  });

  it("doesn't blame \"Calibrated only\" when no exercise at all matches the search", async () => {
    await renderSettledPicker();

    await fireEvent.changeText(screen.getByPlaceholderText('Search exercises'), 'zzz');

    expect(screen.queryByTestId(/^exercise-card-/)).not.toBeOnTheScreen();
    expect(screen.queryByText(NO_CALIBRATED_MATCH)).not.toBeOnTheScreen();
  });

  it("doesn't blame \"Calibrated only\" when the gym can't do any exercise", async () => {
    await saveData({ gym: { equipment: [], updatedAt: '2026-12-11T00:00:00.000Z' } });
    await render(<ExercisePicker onSelect={jest.fn()} />);
    await waitFor(() => expect(screen.getByLabelText('My gym only')).toBeOnTheScreen());

    expect(screen.queryByTestId(/^exercise-card-/)).not.toBeOnTheScreen();
    expect(screen.queryByText(NO_CALIBRATED_MATCH)).not.toBeOnTheScreen();
  });

  it("doesn't say nothing matches while calibrations are still being read", async () => {
    const reading = holdNext('getAllAsync');
    try {
      await render(<ExercisePicker onSelect={jest.fn()} />);
      await act(() => reading.reached);

      expect(screen.queryByText(NO_CALIBRATED_MATCH)).not.toBeOnTheScreen();
    } finally {
      // Released even if that failed, or clearing the data afterwards would wait for it forever.
      await act(async () => reading.release());
    }

    await waitFor(() => expect(screen.getByText('Calibrated Exercise')).toBeOnTheScreen());
    expect(screen.queryByText(NO_CALIBRATED_MATCH)).not.toBeOnTheScreen();
  });

  it('invokes onSelect with the tapped exercise regardless of calibration status', async () => {
    const onSelect = jest.fn();
    await renderSettledPicker(onSelect);
    await setCalibratedOnly(false);

    await fireEvent.press(screen.getByTestId('exercise-card-uncalibrated-exercise'));

    expect(onSelect).toHaveBeenCalledWith(expect.objectContaining({ id: 'uncalibrated-exercise' }));
    expect(onSelect).toHaveBeenCalledTimes(1);
  });

  it('can pick an exercise while "Calibrated only" is on', async () => {
    const onSelect = jest.fn();
    await renderSettledPicker(onSelect);

    await fireEvent.press(screen.getByTestId('exercise-card-calibrated-exercise'));

    expect(onSelect).toHaveBeenCalledWith(expect.objectContaining({ id: 'calibrated-exercise' }));
  });

  it('narrows the list by name as the user types a search', async () => {
    await renderSettledPicker();
    await setCalibratedOnly(false);

    await fireEvent.changeText(screen.getByPlaceholderText('Search exercises'), 'uncal');

    expect(screen.getByText('Uncalibrated Exercise')).toBeOnTheScreen();
    expect(screen.queryByText('Calibrated Exercise')).not.toBeOnTheScreen();
  });

  it('narrows the list by muscle group and by equipment, showing readable chip names', async () => {
    await renderSettledPicker();
    await setCalibratedOnly(false);

    await press('Muscles');
    await fireEvent.press(screen.getByLabelText('Filter by Chest'));

    expect(screen.getByText('Calibrated Exercise')).toBeOnTheScreen();
    expect(screen.queryByText('Uncalibrated Exercise')).not.toBeOnTheScreen();
    expect(within(screen.getByLabelText('Filter by Upper back')).getByText('Upper back')).toBeOnTheScreen();

    await fireEvent.press(screen.getByLabelText('Filter by Chest'));
    await press('Equipment');
    await fireEvent.press(screen.getByLabelText('Filter by equipment: Smith machine'));

    expect(screen.getByText('Uncalibrated Exercise')).toBeOnTheScreen();
    expect(screen.queryByText('Calibrated Exercise')).not.toBeOnTheScreen();
    expect(
      within(screen.getByLabelText('Filter by equipment: Smith machine')).getByText('Smith machine')
    ).toBeOnTheScreen();
  });

  it('shows muscles and equipment on cards as readable names', async () => {
    await renderSettledPicker();
    await setCalibratedOnly(false);

    const card = screen.getByTestId('exercise-card-uncalibrated-exercise');
    expect(within(card).getByText('Upper back')).toBeOnTheScreen();
    expect(within(card).getByText('Smith machine')).toBeOnTheScreen();
  });

  it('marks exercises already in the program with an "In program" badge, and only those', async () => {
    await renderSettledPicker(jest.fn(), { inProgramIds: new Set(['uncalibrated-exercise']) });
    await setCalibratedOnly(false);

    expect(
      within(screen.getByTestId('exercise-card-uncalibrated-exercise')).getByText('In program')
    ).toBeOnTheScreen();
    expect(
      within(screen.getByTestId('exercise-card-calibrated-exercise')).queryByText('In program')
    ).not.toBeOnTheScreen();
  });

  it('with a gym saved, starts with "My gym only" on and leaves out what the gym lacks until it is turned off', async () => {
    await saveData({ gym: { equipment: ['smith_machine'], updatedAt: '2026-12-11T00:00:00.000Z' } });

    await render(<ExercisePicker onSelect={jest.fn()} />);

    await waitFor(() => {
      expect(screen.getByLabelText('My gym only')).toBeOnTheScreen();
    });
    expect(screen.getByLabelText('My gym only').props.value).toBe(true);
    await setCalibratedOnly(false);
    expect(screen.getByText('Uncalibrated Exercise')).toBeOnTheScreen();
    expect(screen.queryByText('Calibrated Exercise')).not.toBeOnTheScreen();

    await fireEvent(screen.getByLabelText('My gym only'), 'valueChange', false);

    expect(screen.getByText('Calibrated Exercise')).toBeOnTheScreen();
    expect(screen.getByText('Uncalibrated Exercise')).toBeOnTheScreen();
  });
});
