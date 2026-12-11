import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';

import { WeeklyTargetForm } from './WeeklyTargetForm';
import type { CalibrationResult } from '@/data/calibrationStorage';
import type { Exercise } from '@/data/exercises';
import type { ProgramExerciseTarget } from '@/data/programStorage';

const mockGetCalibration = jest.fn<Promise<CalibrationResult | null>, [string]>();

jest.mock('@/data/calibrationStorage', () => ({
  getCalibration: (id: string) => mockGetCalibration(id),
}));

function exercise(id: string): Exercise {
  return { id, name: `Exercise ${id}`, primaryMuscles: ['chest'], secondaryMuscles: [], equipment: [] };
}

function calibration(overrides: Partial<CalibrationResult> = {}): CalibrationResult {
  return {
    exerciseId: 'calibrated-id',
    repsCompleted: 10,
    weightUsed: 135,
    time: { kind: 'precise', seconds: 30 },
    effort: 3,
    notes: '',
    calibratedAt: '2026-01-01T00:00:00.000Z',
    ...overrides,
  };
}

describe('WeeklyTargetForm', () => {
  afterEach(() => {
    mockGetCalibration.mockReset();
  });

  it('pre-fills reps/weight from the calibration result when the exercise is calibrated, and rest to 90', async () => {
    mockGetCalibration.mockResolvedValue(calibration());

    await render(<WeeklyTargetForm exercise={exercise('calibrated-id')} onConfirm={jest.fn()} onCancel={jest.fn()} />);

    // round(10 * 0.725) = round(7.25) = 7
    await waitFor(() => {
      expect(screen.getByLabelText('Reps').props.value).toBe('7');
    });
    expect(screen.getByLabelText('Weight (lbs)').props.value).toBe('135');
    expect(screen.getByLabelText('Rest (seconds)').props.value).toBe('90');
  });

  it('leaves reps/weight blank for an uncalibrated exercise, with rest still pre-filled to 90', async () => {
    mockGetCalibration.mockResolvedValue(null);

    await render(<WeeklyTargetForm exercise={exercise('uncalibrated-id')} onConfirm={jest.fn()} onCancel={jest.fn()} />);

    await waitFor(() => {
      expect(mockGetCalibration).toHaveBeenCalledWith('uncalibrated-id');
    });

    expect(screen.getByLabelText('Reps').props.value).toBe('');
    expect(screen.getByLabelText('Weight (lbs)').props.value).toBe('');
    expect(screen.getByLabelText('Rest (seconds)').props.value).toBe('90');
  });

  it('reports the in-progress weekly-sets number on every change, for the live tier-proposal overlay', async () => {
    mockGetCalibration.mockResolvedValue(null);
    const onWeeklySetsChange = jest.fn();

    await render(
      <WeeklyTargetForm
        exercise={exercise('uncalibrated-id')}
        onWeeklySetsChange={onWeeklySetsChange}
        onConfirm={jest.fn()}
        onCancel={jest.fn()}
      />
    );
    await waitFor(() => expect(mockGetCalibration).toHaveBeenCalled());

    await fireEvent.changeText(screen.getByLabelText('Weekly sets'), '4');

    expect(onWeeklySetsChange).toHaveBeenCalledWith(4);
  });

  it('reports 0 when the weekly-sets field is cleared back to blank', async () => {
    mockGetCalibration.mockResolvedValue(null);
    const onWeeklySetsChange = jest.fn();

    await render(
      <WeeklyTargetForm
        exercise={exercise('uncalibrated-id')}
        onWeeklySetsChange={onWeeklySetsChange}
        onConfirm={jest.fn()}
        onCancel={jest.fn()}
      />
    );
    await waitFor(() => expect(mockGetCalibration).toHaveBeenCalled());

    await fireEvent.changeText(screen.getByLabelText('Weekly sets'), '4');
    await fireEvent.changeText(screen.getByLabelText('Weekly sets'), '');

    expect(onWeeklySetsChange).toHaveBeenLastCalledWith(0);
  });

  it('invokes onConfirm with a ProgramExerciseTarget built from the entered values', async () => {
    mockGetCalibration.mockResolvedValue(null);
    const onConfirm = jest.fn();

    await render(<WeeklyTargetForm exercise={exercise('uncalibrated-id')} onConfirm={onConfirm} onCancel={jest.fn()} />);
    await waitFor(() => expect(mockGetCalibration).toHaveBeenCalled());

    await fireEvent.changeText(screen.getByLabelText('Weekly sets'), '4');
    await fireEvent.changeText(screen.getByLabelText('Reps'), '8');
    await fireEvent.changeText(screen.getByLabelText('Weight (lbs)'), '100');
    await fireEvent.changeText(screen.getByLabelText('Rest (seconds)'), '120');

    await fireEvent.press(screen.getByText('Confirm'));

    expect(onConfirm).toHaveBeenCalledWith({
      exerciseId: 'uncalibrated-id',
      weeklySets: 4,
      reps: 8,
      weight: 100,
      restSeconds: 120,
    });
  });

  it('does not confirm when no weekly-set target has been entered', async () => {
    mockGetCalibration.mockResolvedValue(null);
    const onConfirm = jest.fn();

    await render(<WeeklyTargetForm exercise={exercise('uncalibrated-id')} onConfirm={onConfirm} onCancel={jest.fn()} />);
    await waitFor(() => expect(mockGetCalibration).toHaveBeenCalled());

    await fireEvent.press(screen.getByText('Confirm'));

    expect(onConfirm).not.toHaveBeenCalled();
  });

  it('pre-fills every field from initialTarget when editing an already-confirmed entry, without consulting calibration', async () => {
    const initialTarget: ProgramExerciseTarget = {
      exerciseId: 'bench-press',
      weeklySets: 6,
      reps: 8,
      weight: 135,
      restSeconds: 120,
    };

    await render(
      <WeeklyTargetForm
        exercise={exercise('bench-press')}
        initialTarget={initialTarget}
        onConfirm={jest.fn()}
        onCancel={jest.fn()}
      />
    );

    expect(screen.getByLabelText('Weekly sets').props.value).toBe('6');
    expect(screen.getByLabelText('Reps').props.value).toBe('8');
    expect(screen.getByLabelText('Weight (lbs)').props.value).toBe('135');
    expect(screen.getByLabelText('Rest (seconds)').props.value).toBe('120');
    expect(mockGetCalibration).not.toHaveBeenCalled();
  });

  it('invokes onConfirm with the updated values when confirming an edit of an initialTarget', async () => {
    const initialTarget: ProgramExerciseTarget = {
      exerciseId: 'bench-press',
      weeklySets: 6,
      reps: 8,
      weight: 135,
      restSeconds: 120,
    };
    const onConfirm = jest.fn();

    await render(
      <WeeklyTargetForm
        exercise={exercise('bench-press')}
        initialTarget={initialTarget}
        onConfirm={onConfirm}
        onCancel={jest.fn()}
      />
    );

    await fireEvent.changeText(screen.getByLabelText('Weekly sets'), '8');
    await fireEvent.press(screen.getByText('Confirm'));

    expect(onConfirm).toHaveBeenCalledWith({
      exerciseId: 'bench-press',
      weeklySets: 8,
      reps: 8,
      weight: 135,
      restSeconds: 120,
    });
  });

  it('invokes onCancel and does not confirm when Cancel is pressed', async () => {
    mockGetCalibration.mockResolvedValue(null);
    const onConfirm = jest.fn();
    const onCancel = jest.fn();

    await render(<WeeklyTargetForm exercise={exercise('uncalibrated-id')} onConfirm={onConfirm} onCancel={onCancel} />);
    await waitFor(() => expect(mockGetCalibration).toHaveBeenCalled());

    await fireEvent.changeText(screen.getByLabelText('Weekly sets'), '4');
    await fireEvent.press(screen.getByText('Cancel'));

    expect(onCancel).toHaveBeenCalledTimes(1);
    expect(onConfirm).not.toHaveBeenCalled();
  });

  it('gives every field its own native Done button to close the number pad', async () => {
    mockGetCalibration.mockResolvedValue(null);

    await render(<WeeklyTargetForm exercise={exercise('uncalibrated-id')} onConfirm={jest.fn()} onCancel={jest.fn()} />);
    await waitFor(() => expect(mockGetCalibration).toHaveBeenCalled());

    // iOS number pads have no return key. returnKeyType makes React Native
    // add a Done toolbar to each field itself. A shared InputAccessoryView
    // can't be used: on the New Architecture it attaches to only one field
    // (issue #5), so make sure none is wired up.
    for (const label of ['Weekly sets', 'Reps', 'Weight (lbs)', 'Rest (seconds)']) {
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
});
