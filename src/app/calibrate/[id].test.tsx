import { act, fireEvent, render, screen, userEvent, waitFor } from '@testing-library/react-native';
import { Keyboard } from 'react-native';

import CalibrationForm from './[id]';
import { getCalibration, saveCalibration } from '@/data/calibrationStorage';
import { deleteEverything } from '@/data/database';
import { failStatements, holdNext, rowsOf } from '@/testing/database';

const mockBack = jest.fn();
const mockUseLocalSearchParams = jest.fn();

jest.mock('expo-router', () => ({
  router: { back: (...args: unknown[]) => mockBack(...args), canGoBack: () => true },
  Stack: { Screen: () => null },
  useLocalSearchParams: () => mockUseLocalSearchParams(),
  useNavigation: () => ({ isFocused: () => true }),
}));

jest.mock('@/data/exercises', () => ({
  loadExercises: () => [
    {
      id: 'barbell-bench-press',
      name: 'Barbell Bench Press',
      primaryMuscles: ['chest'],
      secondaryMuscles: ['triceps', 'shoulders'],
      equipment: ['barbell', 'bench'],
    },
    {
      id: 'pull-up',
      name: 'Pull-Up',
      primaryMuscles: ['lats'],
      secondaryMuscles: [],
      equipment: ['bodyweight'],
    },
    {
      id: 'back-extension',
      name: 'Back Extension',
      primaryMuscles: ['upper_back'],
      secondaryMuscles: [],
      equipment: ['machine'],
    },
  ],
}));

async function fillValidForm() {
  await fireEvent.changeText(screen.getByLabelText('Reps completed'), '8');
  await fireEvent.changeText(screen.getByLabelText('Weight used (lbs)'), '135');
  await fireEvent.press(screen.getByLabelText('Enjoyment: thumbs up'));
  await fireEvent.changeText(screen.getByLabelText('Time taken (seconds)'), '42');
}

describe('CalibrationForm', () => {
  beforeEach(() => {
    mockUseLocalSearchParams.mockReturnValue({ id: 'barbell-bench-press' });
  });

  afterEach(async () => {
    jest.restoreAllMocks();
    mockBack.mockClear();
    await deleteEverything();
  });

  it('shows the exercise name, its named primary/secondary muscles, and equipment in the header', async () => {
    await render(<CalibrationForm />);

    expect(screen.getByText('Barbell Bench Press')).toBeOnTheScreen();
    expect(screen.getByText('Chest')).toBeOnTheScreen();
    expect(screen.getByText('Triceps, Shoulders')).toBeOnTheScreen();
    expect(screen.getByText('Barbell, Bench')).toBeOnTheScreen();
  });

  it('gives every text field, including notes, a Done toolbar that dismisses the keyboard', async () => {
    const dismissSpy = jest.spyOn(Keyboard, 'dismiss').mockImplementation(() => {});
    await render(<CalibrationForm />);

    // The number fields get React Native's own Done toolbar from
    // returnKeyType. A shared InputAccessoryView attaches to only one field
    // on the New Architecture (issue #5), so none of them may use one.
    for (const label of ['Reps completed', 'Weight used (lbs)', 'Time taken (seconds)']) {
      const field = screen.getByLabelText(label);
      expect(field.props.returnKeyType).toBe('done');
      expect(field.props.inputAccessoryViewID).toBeUndefined();
      // The toolbar only appears on number pads, and its Done only closes
      // the keyboard when submitting blurs the field (the single-line default).
      expect(['number-pad', 'decimal-pad']).toContain(field.props.keyboardType);
      expect(field.props.multiline).toBeFalsy();
      expect(field.props.blurOnSubmit).not.toBe(false);
      expect(field.props.submitBehavior ?? 'blurAndSubmit').toBe('blurAndSubmit');
    }

    // Return adds a new line in notes, so notes has a Done toolbar of its
    // own. iOS shows it only when the field's inputAccessoryViewID matches
    // the accessory view's nativeID, so check the Done button really sits
    // inside a view with that id.
    const notesAccessoryId = screen.getByLabelText('Notes (optional)').props.inputAccessoryViewID;
    expect(notesAccessoryId).toEqual(expect.any(String));
    const doneButton = screen.getByLabelText('Done');
    let ancestor = doneButton.parent;
    while (ancestor && ancestor.props.nativeID === undefined) {
      ancestor = ancestor.parent;
    }
    expect(ancestor?.props.nativeID).toBe(notesAccessoryId);

    await fireEvent.press(doneButton);

    expect(dismissSpy).toHaveBeenCalledTimes(1);
    dismissSpy.mockRestore();
  });

  it('lets the form scroll clear of the keyboard and be dragged to dismiss it', async () => {
    await render(<CalibrationForm />);

    const scrollView = screen.getByTestId('calibration-form');
    expect(scrollView.props.automaticallyAdjustKeyboardInsets).toBe(true);
    expect(scrollView.props.keyboardDismissMode).toBe('interactive');
  });

  it('disables Save when the form is empty', async () => {
    await render(<CalibrationForm />);

    expect(screen.getByRole('button', { name: 'Save' })).toBeDisabled();
  });

  it('enables Save once reps, weight, enjoyment, and time all have values', async () => {
    await render(<CalibrationForm />);

    await fillValidForm();

    expect(screen.getByRole('button', { name: 'Save' })).toBeEnabled();
  });

  it('keeps Save disabled if enjoyment is left untapped, even with every other field filled in', async () => {
    await render(<CalibrationForm />);

    await fireEvent.changeText(screen.getByLabelText('Reps completed'), '8');
    await fireEvent.changeText(screen.getByLabelText('Weight used (lbs)'), '135');
    await fireEvent.changeText(screen.getByLabelText('Time taken (seconds)'), '42');

    expect(screen.getByRole('button', { name: 'Save' })).toBeDisabled();
  });

  it("doesn't need a weight for a bodyweight exercise, and saves none rather than 0", async () => {
    mockUseLocalSearchParams.mockReturnValue({ id: 'pull-up' });
    await render(<CalibrationForm />);

    await fireEvent.changeText(screen.getByLabelText('Reps completed'), '8');
    await fireEvent.press(screen.getByLabelText('Enjoyment: thumbs up'));
    await fireEvent.changeText(screen.getByLabelText('Time taken (seconds)'), '30');
    await fireEvent.press(screen.getByRole('button', { name: 'Save' }));

    await waitFor(() => expect(mockBack).toHaveBeenCalledTimes(1));
    expect(await getCalibration('pull-up')).toMatchObject({ repsCompleted: 8, weightUsed: null });
  });

  it('keeps Save disabled without a weight for an exercise that uses one', async () => {
    await render(<CalibrationForm />);

    await fillValidForm();
    await fireEvent.changeText(screen.getByLabelText('Weight used (lbs)'), '');

    expect(screen.getByRole('button', { name: 'Save' })).toBeDisabled();
  });

  it('can be saved again after changing only the reps, for an exercise done at 0 lbs that needs a weight', async () => {
    mockUseLocalSearchParams.mockReturnValue({ id: 'back-extension' });
    await saveCalibration({
      exerciseId: 'back-extension',
      repsCompleted: 10,
      weightUsed: 0,
      time: { kind: 'precise', seconds: 37 },
      effort: 4,
      notes: '',
      calibratedAt: '',
    });
    await render(<CalibrationForm />);
    await waitFor(() => expect(screen.getByLabelText('Reps completed').props.value).toBe('10'));

    expect(screen.getByLabelText('Weight used (lbs)').props.value).toBe('0');
    await fireEvent.changeText(screen.getByLabelText('Reps completed'), '12');
    await fireEvent.press(screen.getByRole('button', { name: 'Save' }));

    await waitFor(() => expect(mockBack).toHaveBeenCalledTimes(1));
    expect((await getCalibration('back-extension'))?.repsCompleted).toBe(12);
  });

  it('says what enjoyment means, and starts with none picked', async () => {
    await render(<CalibrationForm />);

    expect(screen.getByText("How happy you'd be doing this exercise every week")).toBeOnTheScreen();
    for (const button of screen.getAllByLabelText(/^Enjoyment: /)) {
      expect(button).not.toBeSelected();
    }
  });

  it('persists a precise-time CalibrationResult on Save and navigates back to the list', async () => {
    await render(<CalibrationForm />);

    await fillValidForm();
    await fireEvent.press(screen.getByRole('button', { name: 'Save' }));

    await waitFor(() => expect(mockBack).toHaveBeenCalledTimes(1));

    const stored = await getCalibration('barbell-bench-press');
    expect(stored).toMatchObject({
      exerciseId: 'barbell-bench-press',
      repsCompleted: 8,
      weightUsed: 135,
      time: { kind: 'precise', seconds: 42 },
      effort: 4,
      notes: '',
    });
  });

  it('saves and goes back once when Save is tapped twice', async () => {
    await render(<CalibrationForm />);
    await fillValidForm();
    const saving = holdNext('withTransactionAsync');

    // Unlike `fireEvent`, this doesn't wait for the save, which is being held.
    const user = userEvent.setup();
    await user.press(screen.getByRole('button', { name: 'Save' }));
    await user.press(screen.getByRole('button', { name: 'Save' }));
    expect(mockBack).not.toHaveBeenCalled();
    await act(async () => saving.release());

    await waitFor(() => expect(mockBack).toHaveBeenCalled());
    // Waits for any second save, and then for anything the form does after it.
    await act(async () => void (await getCalibration('barbell-bench-press')));
    expect(saving.spy).toHaveBeenCalledTimes(1);
    expect(mockBack).toHaveBeenCalledTimes(1);
  });

  it('ignores a tap on Save after it has saved', async () => {
    await render(<CalibrationForm />);
    await fillValidForm();

    await fireEvent.press(screen.getByRole('button', { name: 'Save' }));
    expect(mockBack).toHaveBeenCalledTimes(1);
    await fireEvent.press(screen.getByRole('button', { name: 'Save' }));

    expect(mockBack).toHaveBeenCalledTimes(1);
  });

  it('stays open when saving fails, and can be saved again', async () => {
    await render(<CalibrationForm />);
    await fillValidForm();
    const failing = failStatements('INSERT INTO calibration');

    await fireEvent.press(screen.getByRole('button', { name: 'Save' }));
    expect(failing).toHaveBeenCalledWith(expect.stringMatching(/^INSERT INTO calibration/), expect.anything());
    expect(mockBack).not.toHaveBeenCalled();
    expect(await getCalibration('barbell-bench-press')).toBeNull();

    failing.mockRestore();
    await fireEvent.press(screen.getByRole('button', { name: 'Save' }));

    expect(mockBack).toHaveBeenCalledTimes(1);
    expect(await getCalibration('barbell-bench-press')).toMatchObject({
      repsCompleted: 8,
      weightUsed: 135,
      time: { kind: 'precise', seconds: 42 },
      effort: 4,
    });
  });

  describe('stopwatch', () => {
    beforeEach(() => {
      jest.useFakeTimers();
    });

    afterEach(() => {
      jest.useRealTimers();
    });

    it('stopping the stopwatch after a simulated interval populates the time field with the elapsed whole seconds', async () => {
      await render(<CalibrationForm />);

      await fireEvent.press(screen.getByLabelText('Start stopwatch'));
      await act(() => {
        jest.advanceTimersByTime(5000);
      });
      await fireEvent.press(screen.getByLabelText('Stop stopwatch'));

      expect(screen.getByLabelText('Time taken (seconds)').props.value).toBe('5');
    });

    it('editing the time field after stopping the stopwatch overrides the stopwatch value', async () => {
      await render(<CalibrationForm />);
      await fillValidForm();

      await fireEvent.press(screen.getByLabelText('Start stopwatch'));
      await act(() => {
        jest.advanceTimersByTime(5000);
      });
      await fireEvent.press(screen.getByLabelText('Stop stopwatch'));

      await fireEvent.changeText(screen.getByLabelText('Time taken (seconds)'), '99');

      await fireEvent.press(screen.getByRole('button', { name: 'Save' }));

      await waitFor(() => expect(mockBack).toHaveBeenCalledTimes(1));
      expect((await getCalibration('barbell-bench-press'))?.time).toEqual({ kind: 'precise', seconds: 99 });
    });
  });

  it('saves the time so far when Save is pressed while the stopwatch runs', async () => {
    await saveCalibration({
      exerciseId: 'barbell-bench-press',
      repsCompleted: 10,
      weightUsed: 185,
      time: { kind: 'precise', seconds: 42 },
      effort: 5,
      notes: '',
      calibratedAt: '',
    });
    await render(<CalibrationForm />);
    await waitFor(() => expect(screen.getByLabelText('Reps completed').props.value).toBe('10'));

    const now = jest.spyOn(Date, 'now').mockReturnValue(1_000_000);
    await fireEvent.press(screen.getByLabelText('Start stopwatch'));
    now.mockReturnValue(1_030_000);
    await fireEvent.press(screen.getByRole('button', { name: 'Save' }));
    now.mockRestore();

    await waitFor(() => expect(mockBack).toHaveBeenCalledTimes(1));
    expect((await getCalibration('barbell-bench-press'))?.time).toEqual({ kind: 'precise', seconds: 30 });
  });

  describe('approximate time', () => {
    async function fillNonTimeFields() {
      await fireEvent.changeText(screen.getByLabelText('Reps completed'), '8');
      await fireEvent.changeText(screen.getByLabelText('Weight used (lbs)'), '135');
      await fireEvent.press(screen.getByLabelText('Enjoyment: thumbs up'));
    }

    it('keeps Save disabled after switching to approximate mode until a bucket is picked', async () => {
      await render(<CalibrationForm />);

      await fillNonTimeFields();
      await fireEvent.press(screen.getByLabelText('Time mode: Approximate'));

      expect(screen.getByRole('button', { name: 'Save' })).toBeDisabled();
    });

    it('switching to approximate mode and picking a bucket enables Save without a numeric time entered', async () => {
      await render(<CalibrationForm />);

      await fillNonTimeFields();
      await fireEvent.press(screen.getByLabelText('Time mode: Approximate'));
      await fireEvent.press(screen.getByLabelText('Time bucket: moderate'));

      expect(screen.getByRole('button', { name: 'Save' })).toBeEnabled();
    });

    it('persists an approximate-time CalibrationResult with the selected bucket on Save, dropping any seconds', async () => {
      await render(<CalibrationForm />);

      await fillNonTimeFields();
      await fireEvent.changeText(screen.getByLabelText('Time taken (seconds)'), '42');
      await fireEvent.press(screen.getByLabelText('Time mode: Approximate'));
      await fireEvent.press(screen.getByLabelText('Time bucket: long'));
      await fireEvent.press(screen.getByRole('button', { name: 'Save' }));

      await waitFor(() => expect(mockBack).toHaveBeenCalledTimes(1));

      const stored = await getCalibration('barbell-bench-press');
      expect(stored).toMatchObject({
        exerciseId: 'barbell-bench-press',
        repsCompleted: 8,
        weightUsed: 135,
        effort: 4,
        notes: '',
      });
      expect(stored?.time).toEqual({ kind: 'approximate', bucket: 'long' });
    });
  });

  describe('re-calibration pre-fill', () => {
    it('pre-fills reps, weight, enjoyment, notes, and a precise time from an existing CalibrationResult', async () => {
      await saveCalibration({
        exerciseId: 'barbell-bench-press',
        repsCompleted: 10,
        weightUsed: 185,
        time: { kind: 'precise', seconds: 37 },
        effort: 5,
        notes: 'felt strong today',
        calibratedAt: '',
      });

      await render(<CalibrationForm />);

      await waitFor(() =>
        expect(screen.getByLabelText('Reps completed').props.value).toBe('10')
      );
      expect(screen.getByLabelText('Weight used (lbs)').props.value).toBe('185');
      expect(screen.getByLabelText('Notes (optional)').props.value).toBe('felt strong today');
      expect(screen.getByLabelText('Enjoyment: two thumbs up')).toBeSelected();

      // Precise mode is the stored kind, so the numeric seconds field
      // (not the approximate bucket picker) should hold the value.
      expect(screen.getByLabelText('Time mode: Precise')).toBeSelected();
      expect(screen.getByLabelText('Time taken (seconds)').props.value).toBe('37');
    });

    it('pre-fills approximate time by switching to approximate mode and selecting the stored bucket', async () => {
      await saveCalibration({
        exerciseId: 'barbell-bench-press',
        repsCompleted: 6,
        weightUsed: 225,
        time: { kind: 'approximate', bucket: 'short' },
        effort: 2,
        notes: '',
        calibratedAt: '',
      });

      await render(<CalibrationForm />);

      await waitFor(() =>
        expect(screen.getByLabelText('Reps completed').props.value).toBe('6')
      );
      expect(screen.getByLabelText('Weight used (lbs)').props.value).toBe('225');
      expect(screen.getByLabelText('Enjoyment: thumbs down')).toBeSelected();
      expect(screen.getByLabelText('Time mode: Approximate')).toBeSelected();
      expect(screen.getByLabelText('Time bucket: short')).toBeSelected();
    });

    it('overwrites the existing stored result on Save instead of creating a second entry', async () => {
      await saveCalibration({
        exerciseId: 'barbell-bench-press',
        repsCompleted: 10,
        weightUsed: 185,
        time: { kind: 'precise', seconds: 37 },
        effort: 5,
        notes: 'felt strong today',
        calibratedAt: '',
      });

      await render(<CalibrationForm />);

      await waitFor(() =>
        expect(screen.getByLabelText('Reps completed').props.value).toBe('10')
      );

      await fireEvent.changeText(screen.getByLabelText('Reps completed'), '12');
      await fireEvent.press(screen.getByRole('button', { name: 'Save' }));

      await waitFor(() => expect(mockBack).toHaveBeenCalledTimes(1));

      expect(await rowsOf('calibration')).toHaveLength(1);

      const stored = await getCalibration('barbell-bench-press');
      expect(stored?.repsCompleted).toBe(12);
    });
  });
});
