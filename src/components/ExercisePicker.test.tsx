import AsyncStorage from '@react-native-async-storage/async-storage';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react-native';

import { ExercisePicker } from './ExercisePicker';

jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock')
);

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

const mockIsCalibrated = jest.fn((id: string) => Promise.resolve(id === 'calibrated-exercise'));

jest.mock('@/data/calibrationStorage', () => ({
  isCalibrated: (id: string) => mockIsCalibrated(id),
}));

/**
 * Renders the picker and waits for the async calibration-status effect
 * to settle (it always resolves 'calibrated-exercise' to calibrated),
 * so every test observes the same settled state rather than racing it.
 */
async function renderSettledPicker(
  onSelect: (exercise: unknown) => void = jest.fn(),
  { onCancel = jest.fn(), inProgramIds }: { onCancel?: () => void; inProgramIds?: ReadonlySet<string> } = {}
) {
  await render(<ExercisePicker onSelect={onSelect} onCancel={onCancel} inProgramIds={inProgramIds} />);

  await waitFor(() => {
    expect(
      within(screen.getByTestId('exercise-card-calibrated-exercise')).getByText('Calibrated')
    ).toBeOnTheScreen();
  });
}

describe('ExercisePicker', () => {
  afterEach(async () => {
    mockIsCalibrated.mockClear();
    mockIsCalibrated.mockImplementation((id: string) => Promise.resolve(id === 'calibrated-exercise'));
    await AsyncStorage.clear();
  });

  it('lists every exercise when one saved calibration is damaged, marking only the readable one', async () => {
    const storage = jest.requireActual('@/data/calibrationStorage');
    mockIsCalibrated.mockImplementation((id: string) => storage.isCalibrated(id));
    await AsyncStorage.setItem('calibration:uncalibrated-exercise', '{not json');
    await AsyncStorage.setItem(
      'calibration:calibrated-exercise',
      JSON.stringify({
        exerciseId: 'calibrated-exercise',
        repsCompleted: 8,
        weightUsed: 50,
        time: { kind: 'approximate', bucket: 'short' },
        effort: 3,
        notes: '',
        calibratedAt: '2026-12-01T00:00:00.000Z',
      })
    );

    await renderSettledPicker();

    expect(screen.getByText('Uncalibrated Exercise')).toBeOnTheScreen();
    expect(
      within(screen.getByTestId('exercise-card-uncalibrated-exercise')).queryByText('Calibrated')
    ).not.toBeOnTheScreen();
  });

  it('renders both calibrated and uncalibrated exercises with the toggle off by default', async () => {
    await renderSettledPicker();

    expect(screen.getByText('Calibrated Exercise')).toBeOnTheScreen();
    expect(screen.getByText('Uncalibrated Exercise')).toBeOnTheScreen();
    expect(screen.getByLabelText('Calibrated only').props.value).toBe(false);
    expect(screen.queryByLabelText('My gym only')).not.toBeOnTheScreen();
  });

  it('narrows to only calibrated exercises when the toggle is enabled, keeping the calibrated one visible', async () => {
    await renderSettledPicker();

    await fireEvent(screen.getByLabelText('Calibrated only'), 'valueChange', true);

    expect(screen.getByText('Calibrated Exercise')).toBeOnTheScreen();
    expect(screen.queryByText('Uncalibrated Exercise')).not.toBeOnTheScreen();
  });

  it('restores the uncalibrated exercise when the toggle is disabled again', async () => {
    await renderSettledPicker();

    const toggle = screen.getByLabelText('Calibrated only');
    await fireEvent(toggle, 'valueChange', true);
    await fireEvent(toggle, 'valueChange', false);

    expect(screen.getByText('Uncalibrated Exercise')).toBeOnTheScreen();
  });

  it('invokes onSelect with the tapped exercise regardless of calibration status', async () => {
    const onSelect = jest.fn();
    await renderSettledPicker(onSelect);

    await fireEvent.press(screen.getByTestId('exercise-card-uncalibrated-exercise'));

    expect(onSelect).toHaveBeenCalledWith(expect.objectContaining({ id: 'uncalibrated-exercise' }));
    expect(onSelect).toHaveBeenCalledTimes(1);
  });

  it('remains selectable while the calibrated-only toggle is on', async () => {
    const onSelect = jest.fn();
    await renderSettledPicker(onSelect);

    await fireEvent(screen.getByLabelText('Calibrated only'), 'valueChange', true);
    await fireEvent.press(screen.getByTestId('exercise-card-calibrated-exercise'));

    expect(onSelect).toHaveBeenCalledWith(expect.objectContaining({ id: 'calibrated-exercise' }));
  });

  it('calls onCancel, and selects nothing, when Cancel is pressed', async () => {
    const onSelect = jest.fn();
    const onCancel = jest.fn();
    await renderSettledPicker(onSelect, { onCancel });

    await fireEvent.press(screen.getByRole('button', { name: 'Cancel' }));

    expect(onCancel).toHaveBeenCalledTimes(1);
    expect(onSelect).not.toHaveBeenCalled();
  });

  it('narrows the list by name as the user types a search', async () => {
    await renderSettledPicker();

    await fireEvent.changeText(screen.getByPlaceholderText('Search exercises'), 'uncal');

    expect(screen.getByText('Uncalibrated Exercise')).toBeOnTheScreen();
    expect(screen.queryByText('Calibrated Exercise')).not.toBeOnTheScreen();
  });

  it('narrows the list by muscle group and by equipment, showing readable chip names', async () => {
    await renderSettledPicker();

    await fireEvent.press(screen.getByRole('button', { name: 'Muscles' }));
    await fireEvent.press(screen.getByLabelText('Filter by Chest'));

    expect(screen.getByText('Calibrated Exercise')).toBeOnTheScreen();
    expect(screen.queryByText('Uncalibrated Exercise')).not.toBeOnTheScreen();
    expect(within(screen.getByLabelText('Filter by Upper back')).getByText('Upper back')).toBeOnTheScreen();

    await fireEvent.press(screen.getByLabelText('Filter by Chest'));
    await fireEvent.press(screen.getByRole('button', { name: 'Equipment' }));
    await fireEvent.press(screen.getByLabelText('Filter by equipment: Smith machine'));

    expect(screen.getByText('Uncalibrated Exercise')).toBeOnTheScreen();
    expect(screen.queryByText('Calibrated Exercise')).not.toBeOnTheScreen();
    expect(
      within(screen.getByLabelText('Filter by equipment: Smith machine')).getByText('Smith machine')
    ).toBeOnTheScreen();
  });

  it('shows muscles and equipment on cards as readable names', async () => {
    await renderSettledPicker();

    const card = screen.getByTestId('exercise-card-uncalibrated-exercise');
    expect(within(card).getByText('Upper back')).toBeOnTheScreen();
    expect(within(card).getByText('Smith machine')).toBeOnTheScreen();
  });

  it('lists exercises in database order', async () => {
    await renderSettledPicker();

    const cardIds = screen.getAllByTestId(/^exercise-card-/).map((card) => card.props.testID);
    expect(cardIds).toEqual(['exercise-card-calibrated-exercise', 'exercise-card-uncalibrated-exercise']);
  });

  it('marks exercises already in the program with an "In program" badge, and only those', async () => {
    await renderSettledPicker(jest.fn(), { inProgramIds: new Set(['uncalibrated-exercise']) });

    expect(
      within(screen.getByTestId('exercise-card-uncalibrated-exercise')).getByText('In program')
    ).toBeOnTheScreen();
    expect(
      within(screen.getByTestId('exercise-card-calibrated-exercise')).queryByText('In program')
    ).not.toBeOnTheScreen();
  });

  it('with a gym saved, starts with "My gym only" on and leaves out what the gym lacks until it is turned off', async () => {
    await AsyncStorage.setItem(
      'gym',
      JSON.stringify({ equipment: ['smith_machine'], updatedAt: '2026-12-11T00:00:00.000Z' })
    );

    await render(<ExercisePicker onSelect={jest.fn()} onCancel={jest.fn()} />);

    await waitFor(() => {
      expect(screen.getByLabelText('My gym only')).toBeOnTheScreen();
    });
    expect(screen.getByLabelText('My gym only').props.value).toBe(true);
    expect(screen.getByText('Uncalibrated Exercise')).toBeOnTheScreen();
    expect(screen.queryByText('Calibrated Exercise')).not.toBeOnTheScreen();

    await fireEvent(screen.getByLabelText('My gym only'), 'valueChange', false);

    expect(screen.getByText('Calibrated Exercise')).toBeOnTheScreen();
    expect(screen.getByText('Uncalibrated Exercise')).toBeOnTheScreen();
  });
});
