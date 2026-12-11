import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';

import { ExercisePicker } from './ExercisePicker';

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
      primaryMuscles: ['back'],
      secondaryMuscles: [],
      equipment: ['dumbbell'],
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
async function renderSettledPicker(onSelect: (exercise: unknown) => void = jest.fn()) {
  await render(<ExercisePicker onSelect={onSelect} />);

  await waitFor(() => {
    expect(screen.getByTestId('exercise-card-calibrated-exercise')).toBeOnTheScreen();
  });
}

describe('ExercisePicker', () => {
  afterEach(() => {
    mockIsCalibrated.mockClear();
  });

  it('renders both calibrated and uncalibrated exercises with the toggle off by default', async () => {
    await renderSettledPicker();

    expect(screen.getByText('Calibrated Exercise')).toBeOnTheScreen();
    expect(screen.getByText('Uncalibrated Exercise')).toBeOnTheScreen();
    expect(screen.getByLabelText('Calibrated only').props.value).toBe(false);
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
});
