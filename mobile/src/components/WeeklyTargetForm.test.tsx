import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react-native';

import type { ComponentProps } from 'react';
import { AccessibilityInfo } from 'react-native';

import { WeeklyTargetForm } from './WeeklyTargetForm';
import type { CalibrationResult } from '@/data/calibrationStorage';
import type { Exercise } from '@/data/exercises';
import type { ProgramExerciseTarget } from '@/data/programStorage';
import { barMotion, MOVES, STAYS_STILL } from '@/testing/barMotion';
import { calibration } from '@/testing/calibration';
import { press, pressWithoutWaiting } from '@/testing/press';

const mockGetCalibration = jest.fn<Promise<CalibrationResult | null>, [string]>();

jest.mock('@/data/calibrationStorage', () => ({
  getCalibration: (id: string) => mockGetCalibration(id),
}));

function exercise(id: string): Exercise {
  return { id, name: `Exercise ${id}`, primaryMuscles: ['chest'], secondaryMuscles: ['triceps'], equipment: [] };
}

const RESULT = { repsCompleted: 12, weightUsed: 135, time: { kind: 'precise', seconds: 30 } } as const;

const savedTarget: ProgramExerciseTarget = { exerciseId: 'bench-press', weeklySets: 6, reps: 8, weight: 135, restSeconds: 120 };

async function renderForm(props: Partial<ComponentProps<typeof WeeklyTargetForm>> = {}) {
  const onSave = jest.fn();
  const shown = props.exercise ?? exercise('uncalibrated-id');
  await render(<WeeklyTargetForm exercise={shown} exercises={[shown]} programTargets={[]} onSave={onSave} {...props} />);
  if (!props.initialTarget) {
    await waitFor(() => expect(mockGetCalibration).toHaveBeenCalledWith(shown.id));
  }
  return onSave;
}

describe('WeeklyTargetForm', () => {
  beforeEach(() => {
    mockGetCalibration.mockReset();
    mockGetCalibration.mockResolvedValue(null);
  });

  it('starts a calibrated exercise at 3 sets, with reps and weight from the calibration and 90 seconds of rest', async () => {
    mockGetCalibration.mockResolvedValue(calibration('calibrated-id', RESULT));

    await renderForm({ exercise: exercise('calibrated-id') });

    // 12 × 0.725 = 8.7, rounded to 9.
    await waitFor(() => expect(screen.getByLabelText('Reps').props.value).toBe('9'));
    expect(screen.getByLabelText('Weight (lbs)').props.value).toBe('135');
    expect(screen.getByLabelText('Rest (seconds)').props.value).toBe('90');
    expect(screen.getByTestId('weekly-sets')).toHaveTextContent('3');
  });

  it('leaves the weight blank for an exercise calibrated without one', async () => {
    mockGetCalibration.mockResolvedValue(calibration('calibrated-id', { ...RESULT, weightUsed: null }));

    await renderForm({ exercise: exercise('calibrated-id') });

    await waitFor(() => expect(screen.getByLabelText('Reps').props.value).toBe('9'));
    expect(screen.getByLabelText('Weight (lbs)').props.value).toBe('');
  });

  it('leaves reps and weight blank for an exercise that is not calibrated', async () => {
    await renderForm();

    expect(screen.getByLabelText('Reps').props.value).toBe('');
    expect(screen.getByLabelText('Weight (lbs)').props.value).toBe('');
    expect(screen.getByLabelText('Rest (seconds)').props.value).toBe('90');
    expect(screen.getByTestId('weekly-sets')).toHaveTextContent('3');
  });

  it('saves what was tapped and typed', async () => {
    const onSave = await renderForm();

    await press('One more set a week', 2);
    await press('One less set a week');
    await fireEvent.changeText(screen.getByLabelText('Reps'), '8');
    await fireEvent.changeText(screen.getByLabelText('Weight (lbs)'), '100');
    await fireEvent.changeText(screen.getByLabelText('Rest (seconds)'), '120');
    await press('Add to program');

    expect(onSave).toHaveBeenCalledWith({ exerciseId: 'uncalibrated-id', weeklySets: 4, reps: 8, weight: 100, restSeconds: 120 });
  });

  it('saves blank reps and weight as not set, and blank rest as 90 seconds', async () => {
    const onSave = await renderForm();

    await fireEvent.changeText(screen.getByLabelText('Rest (seconds)'), '');
    await press('Add to program');

    expect(onSave).toHaveBeenCalledWith({ exerciseId: 'uncalibrated-id', weeklySets: 3, reps: null, weight: null, restSeconds: 90 });
  });

  // Saved as it is, one would make the whole program count as damaged.
  it('saves a number too big to store as not set', async () => {
    const onSave = await renderForm({ initialTarget: savedTarget });

    await fireEvent.changeText(screen.getByLabelText('Reps'), '9'.repeat(400));
    await press('Save');

    expect(onSave).toHaveBeenCalledWith(expect.objectContaining({ reps: null, weight: 135 }));
  });

  it("can't be saved at 0 sets, or go below", async () => {
    const onSave = await renderForm();

    await press('One less set a week', 3);

    expect(screen.getByTestId('weekly-sets')).toHaveTextContent('0');
    expect(screen.getByRole('button', { name: 'One less set a week' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Add to program' })).toBeDisabled();
    await press('Add to program');
    expect(onSave).not.toHaveBeenCalled();
  });

  it('starts from the target an exercise already has, without looking at its calibration', async () => {
    const onSave = await renderForm({ exercise: exercise('bench-press'), initialTarget: savedTarget, programTargets: [savedTarget] });

    expect(screen.getByTestId('weekly-sets')).toHaveTextContent('6');
    expect(screen.getByLabelText('Reps').props.value).toBe('8');
    expect(screen.getByLabelText('Weight (lbs)').props.value).toBe('135');
    expect(screen.getByLabelText('Rest (seconds)').props.value).toBe('120');
    expect(mockGetCalibration).not.toHaveBeenCalled();

    await press('One more set a week', 2);
    await press('Save');

    expect(onSave).toHaveBeenCalledWith({ ...savedTarget, weeklySets: 8 });
  });

  it('offers removing only when given a way to', async () => {
    const onRemove = jest.fn();
    await renderForm({ exercise: exercise('bench-press'), initialTarget: savedTarget, onRemove });

    await press('Remove from program');

    expect(onRemove).toHaveBeenCalledTimes(1);

    await screen.unmount();
    await renderForm();
    expect(screen.queryByRole('button', { name: 'Remove from program' })).not.toBeOnTheScreen();
  });

  it('gives every typed field its own native Done button to close the number pad', async () => {
    await renderForm();

    // iOS number pads have no return key. returnKeyType makes React Native
    // add a Done toolbar to each field itself. A shared InputAccessoryView
    // can't be used: on the New Architecture it attaches to only one field
    // (issue #5), so make sure none is wired up.
    for (const label of ['Reps', 'Weight (lbs)', 'Rest (seconds)']) {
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
  });

  describe('what the target does', () => {
    const calfRaise: Exercise = { id: 'calf-raise', name: 'Calf Raise', primaryMuscles: ['calves'], secondaryMuscles: [], equipment: [] };

    it('names only the muscle groups the exercise works, and the tier each would move from and to', async () => {
      await renderForm({ exercise: calfRaise });
      await press('One more set a week');

      expect(screen.getAllByTestId(/^effect-row-/)).toHaveLength(1);
      const calves = within(screen.getByTestId('effect-row-calves'));
      expect(calves.getByText('Calves')).toBeOnTheScreen();
      expect(calves.getByText('No tier yet → Maintain')).toBeOnTheScreen();
      expect(calves.getByTestId('effect-added-2-calves')).toBeOnTheScreen();
    });

    it('says which groups it works indirectly', async () => {
      await renderForm();

      expect(within(screen.getByTestId('effect-row-triceps')).getByText('Triceps · indirect')).toBeOnTheScreen();
    });

    it('replaces the sets the exercise already has, rather than adding to them', async () => {
      await renderForm({ exercise: exercise('bench-press'), initialTarget: savedTarget, programTargets: [savedTarget] });
      await press('One less set a week', 2);

      const chest = within(screen.getByTestId('effect-row-chest'));
      // 6 sets is tier 3, and 4 sets is tier 2. 10 would be tier 4.
      expect(chest.getByText('Baseline → Maintain')).toBeOnTheScreen();
      // Nothing else works chest, so none of the bar is solid.
      expect(chest.queryByTestId(/^effect-solid-/)).not.toBeOnTheScreen();
    });

    it("shows the exercise's share after the rest of the program", async () => {
      const bench: Exercise = { ...exercise('bench-press'), secondaryMuscles: [] };
      const dip: Exercise = { ...exercise('dip'), secondaryMuscles: [] };
      await renderForm({
        exercise: bench,
        exercises: [bench, dip],
        initialTarget: savedTarget,
        programTargets: [{ ...savedTarget, exerciseId: 'dip', weeklySets: 2 }, savedTarget],
      });

      // Dip's 2 sets reach tier 1, and Bench Press's 6 take chest on to tier 4.
      const chest = within(screen.getByTestId('effect-row-chest'));
      expect(chest.getByText('Build')).toBeOnTheScreen();
      expect(chest.getAllByTestId(/^effect-solid-/).map((part) => part.props.testID)).toEqual(['effect-solid-1-chest']);
      expect(chest.getAllByTestId(/^effect-added-/).map((part) => part.props.testID)).toEqual([
        'effect-added-2-chest',
        'effect-added-3-chest',
        'effect-added-4-chest',
      ]);
    });

    describe('as the sets change', () => {
      const CHEST_BAR = /^effect-(solid|added)-\d-chest$/;

      // Already a mock that every test here shares, so set it each time.
      const reduceMotionEnabled = jest.mocked(AccessibilityInfo.isReduceMotionEnabled);
      beforeEach(() => reduceMotionEnabled.mockResolvedValue(false));
      afterAll(() => reduceMotionEnabled.mockResolvedValue(false));

      it('moves the bars as the sets change', async () => {
        await renderForm();
        await press('One more set a week');

        // 4 sets fill two steps.
        expect(barMotion(CHEST_BAR)).toEqual([MOVES, MOVES]);
      });

      it('changes the bars at once with Reduce Motion on', async () => {
        reduceMotionEnabled.mockResolvedValue(true);
        await renderForm();
        await press('One more set a week');

        expect(barMotion(CHEST_BAR)).toEqual([STAYS_STILL, STAYS_STILL]);
      });

      it('changes the bars at once when Reduce Motion is turned on while the form is open', async () => {
        const listen = jest.mocked(AccessibilityInfo.addEventListener).mockClear();
        await renderForm();
        expect(barMotion(CHEST_BAR)).toEqual([MOVES, MOVES]);

        const [, change] = listen.mock.calls.find(([event]) => event === 'reduceMotionChanged')!;
        await act(async () => (change as unknown as (on: boolean) => void)(true));
        await press('One more set a week');

        expect(barMotion(CHEST_BAR)).toEqual([STAYS_STILL, STAYS_STILL]);
      });

      it('ends at the last number after quick taps', async () => {
        await renderForm();

        await pressWithoutWaiting(screen.getByRole('button', { name: 'One more set a week' }), 3);
        await pressWithoutWaiting(screen.getByRole('button', { name: 'One less set a week' }));

        expect(screen.getByTestId('weekly-sets')).toHaveTextContent('5');
        const chest = within(screen.getByTestId('effect-row-chest'));
        expect(chest.getByText('No tier yet → Maintain')).toBeOnTheScreen();
        expect(chest.getAllByTestId(/^effect-added-/)).toHaveLength(3);
        expect(chest.getByTestId('effect-added-2-chest')).toHaveStyle({ width: '100%' });
        expect(chest.getByTestId('effect-added-3-chest')).toHaveStyle({ width: '50%' });
      });
    });

    it('shows one tier when the tier stays the same', async () => {
      await renderForm({ exercise: exercise('bench-press'), initialTarget: savedTarget, programTargets: [savedTarget] });

      expect(within(screen.getByTestId('effect-row-chest')).getByText('Baseline')).toBeOnTheScreen();
    });

    it('explains the tiers without losing anything typed', async () => {
      await renderForm({ exercise: calfRaise });
      await fireEvent.changeText(screen.getByLabelText('Reps'), '9');

      await press('About tiers');
      expect(screen.getByText('What tiers mean')).toBeOnTheScreen();
      await press('Done');

      expect(screen.queryByText('What tiers mean')).not.toBeOnTheScreen();
      expect(screen.getByLabelText('Reps')).toHaveDisplayValue('9');
    });
  });
});
