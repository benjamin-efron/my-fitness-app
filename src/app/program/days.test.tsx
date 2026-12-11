import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { Alert } from 'react-native';

import DayPlanEditor from './days';
import type { CalibrationResult } from '@/data/calibrationStorage';
import type { Program, ProgramExerciseTarget } from '@/data/programStorage';

const mockGetProgram = jest.fn<Promise<Program | null>, []>();
const mockSaveProgram = jest.fn<Promise<void>, [Program]>();
const mockGetCalibrations = jest.fn<Promise<Map<string, CalibrationResult>>, [string[]]>();
const mockReplace = jest.fn();
const mockBack = jest.fn();
const mockCanGoBack = jest.fn(() => true);

jest.mock('expo-router', () => ({
  router: {
    replace: (...args: unknown[]) => mockReplace(...args),
    back: () => mockBack(),
    canGoBack: () => mockCanGoBack(),
  },
}));

jest.mock('@/data/exercises', () => ({
  loadExercises: () => [
    {
      id: 'bench-press',
      name: 'Bench Press',
      primaryMuscles: ['chest'],
      secondaryMuscles: ['triceps'],
      equipment: ['barbell'],
    },
    {
      id: 'squat',
      name: 'Squat',
      primaryMuscles: ['quads'],
      secondaryMuscles: ['glutes'],
      equipment: ['barbell'],
    },
  ],
}));

jest.mock('@/data/programStorage', () => ({
  getProgram: () => mockGetProgram(),
  saveProgram: (program: Program) => mockSaveProgram(program),
}));

jest.mock('@/data/calibrationStorage', () => ({
  getCalibrations: (ids: string[]) => mockGetCalibrations(ids),
}));

function seededTarget(overrides: Partial<ProgramExerciseTarget> & { exerciseId: string }): ProgramExerciseTarget {
  return { weeklySets: 4, reps: 10, weight: 100, restSeconds: 90, ...overrides };
}

function seededProgram(days: Program['days'] = []): Program {
  return {
    exercises: [seededTarget({ exerciseId: 'bench-press', weeklySets: 6 }), seededTarget({ exerciseId: 'squat', weeklySets: 4 })],
    days,
    warmupExerciseIds: ['arm_circles'],
    updatedAt: '2026-01-01T00:00:00.000Z',
  };
}

async function renderLoaded() {
  await render(<DayPlanEditor />);
  await waitFor(() => {
    expect(screen.getByTestId('day-row-bench-press')).toBeOnTheScreen();
  });
}

function dayChip(number: number) {
  return screen.getByLabelText(`Day ${number}`);
}

describe('DayPlanEditor (/program/days)', () => {
  beforeEach(() => {
    mockGetCalibrations.mockResolvedValue(new Map());
    mockSaveProgram.mockResolvedValue(undefined);
    mockCanGoBack.mockReturnValue(true);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('starts a program that was never split with three empty days', async () => {
    mockGetProgram.mockResolvedValue(seededProgram());

    await renderLoaded();

    expect(dayChip(1)).toBeOnTheScreen();
    expect(dayChip(2)).toBeOnTheScreen();
    expect(dayChip(3)).toBeOnTheScreen();
    expect(screen.queryByLabelText('Day 4')).not.toBeOnTheScreen();
    expect(screen.getByTestId('day-summary-headline')).toHaveTextContent('0 sets · 0 min');
    expect(screen.getByTestId('day-status-bench-press')).toHaveTextContent('0 of 6 weekly sets placed · 6 left to place');
  });

  it('opens with the saved days when the program was split before', async () => {
    mockGetProgram.mockResolvedValue(
      seededProgram([{ exercises: [{ exerciseId: 'bench-press', sets: 3 }] }, { exercises: [{ exerciseId: 'bench-press', sets: 3 }] }])
    );

    await renderLoaded();

    expect(screen.queryByLabelText('Day 3')).not.toBeOnTheScreen();
    expect(screen.getByTestId('day-sets-bench-press')).toHaveTextContent('3');
    expect(screen.getByTestId('day-status-bench-press')).toHaveTextContent('6 of 6 weekly sets placed');
    expect(screen.queryByLabelText("Make Bench Press's weekly target 6")).not.toBeOnTheScreen();
  });

  it('places sets on the selected day with + and −, never below zero', async () => {
    mockGetProgram.mockResolvedValue(seededProgram());

    await renderLoaded();

    await fireEvent.press(screen.getByLabelText('One more set of Bench Press on Day 1'));
    await fireEvent.press(screen.getByLabelText('One more set of Bench Press on Day 1'));
    expect(screen.getByTestId('day-sets-bench-press')).toHaveTextContent('2');

    await fireEvent.press(dayChip(2));
    expect(screen.getByTestId('day-sets-bench-press')).toHaveTextContent('0');
    expect(screen.getByLabelText('One less set of Bench Press on Day 2')).toBeDisabled();
    await fireEvent.press(screen.getByLabelText('One more set of Bench Press on Day 2'));

    expect(screen.getByTestId('day-status-bench-press')).toHaveTextContent('3 of 6 weekly sets placed · 3 left to place');

    await fireEvent.press(screen.getByLabelText('One less set of Bench Press on Day 2'));
    expect(screen.getByTestId('day-sets-bench-press')).toHaveTextContent('0');
  });

  it('shows the day summary: sets, time, muscle groups and effort', async () => {
    mockGetProgram.mockResolvedValue(seededProgram([{ exercises: [{ exerciseId: 'bench-press', sets: 4 }] }]));
    const benchCalibration: CalibrationResult = {
      exerciseId: 'bench-press',
      repsCompleted: 12,
      weightUsed: 100,
      time: { kind: 'precise', seconds: 40 },
      effort: 4,
      notes: '',
      calibratedAt: '2026-01-01T00:00:00.000Z',
    };
    mockGetCalibrations.mockResolvedValue(new Map([['bench-press', benchCalibration]]));

    await renderLoaded();

    await waitFor(() => {
      expect(screen.getByTestId('day-effort')).toHaveTextContent('👍 ×1');
    });
    // 40 s for 12 reps to failure, scaled to 10 reps: 4 × (33 s + 90 s rest) = 493 s.
    expect(screen.getByTestId('day-summary-headline')).toHaveTextContent('4 sets · about 10 min');
    expect(screen.getByTestId('day-muscle-chest')).toHaveTextContent('Chest 4');
    expect(screen.getByTestId('day-muscle-triceps')).toHaveTextContent('Triceps 4 indirect');
    expect(screen.queryByText(/rough guess/)).not.toBeOnTheScreen();

    await fireEvent.press(screen.getByLabelText('One more set of Squat on Day 1'));

    expect(screen.getByTestId('day-effort')).toHaveTextContent('👍 ×1 · not calibrated ×1');
    expect(screen.getByTestId('day-effort')).toHaveProp('accessibilityLabel', 'thumbs up: 1, not calibrated: 1');
    expect(screen.getByText('Time is a rough guess for Squat.')).toBeOnTheScreen();
  });

  it('flags sets over the weekly target and can make the target match', async () => {
    mockGetProgram.mockResolvedValue(seededProgram([{ exercises: [{ exerciseId: 'squat', sets: 4 }] }]));

    await renderLoaded();

    await fireEvent.press(screen.getByLabelText('One more set of Squat on Day 1'));
    expect(screen.getByTestId('day-status-squat')).toHaveTextContent('5 of 4 weekly sets placed · 1 over');

    await fireEvent.press(screen.getByLabelText("Make Squat's weekly target 5"));

    expect(screen.getByTestId('day-status-squat')).toHaveTextContent('5 of 5 weekly sets placed');
    expect(screen.queryByLabelText("Make Squat's weekly target 5")).not.toBeOnTheScreen();
  });

  it('adds a day and selects it', async () => {
    mockGetProgram.mockResolvedValue(
      seededProgram([{ exercises: [{ exerciseId: 'squat', sets: 2 }] }, { exercises: [{ exerciseId: 'squat', sets: 2 }] }])
    );

    await renderLoaded();

    await fireEvent.press(screen.getByText('Add day'));
    expect(dayChip(3)).toBeSelected();
    expect(screen.getByText('Sets on Day 3')).toBeOnTheScreen();
    expect(screen.getByTestId('day-sets-squat')).toHaveTextContent('0');
  });

  it('asks before removing a day with sets, and its sets go with it', async () => {
    const alert = jest.spyOn(Alert, 'alert');
    mockGetProgram.mockResolvedValue(
      seededProgram([
        { exercises: [{ exerciseId: 'squat', sets: 2 }] },
        { exercises: [{ exerciseId: 'squat', sets: 2 }] },
        { exercises: [{ exerciseId: 'squat', sets: 2 }] },
      ])
    );

    await renderLoaded();

    await fireEvent.press(dayChip(2));
    await fireEvent.press(screen.getByLabelText('Remove Day 2'));

    expect(alert).toHaveBeenCalledWith('Remove Day 2?', expect.any(String), expect.any(Array));
    // Nothing changes until the user picks Remove.
    expect(dayChip(3)).toBeOnTheScreen();
    const buttons = alert.mock.calls[0][2] ?? [];
    await act(async () => {
      buttons.find((button) => button.text === 'Remove')?.onPress?.();
    });

    await waitFor(() => {
      expect(screen.queryByLabelText('Day 3')).not.toBeOnTheScreen();
    });
    expect(dayChip(1)).toBeSelected();
    expect(screen.getByTestId('day-status-squat')).toHaveTextContent('4 of 4 weekly sets placed');
    alert.mockRestore();
  });

  it('removes an empty day without asking', async () => {
    const alert = jest.spyOn(Alert, 'alert');
    mockGetProgram.mockResolvedValue(
      seededProgram([{ exercises: [{ exerciseId: 'squat', sets: 4 }] }, { exercises: [] }])
    );

    await renderLoaded();

    await fireEvent.press(dayChip(2));
    await fireEvent.press(screen.getByLabelText('Remove Day 2'));

    expect(alert).not.toHaveBeenCalled();
    expect(screen.queryByLabelText('Day 2')).not.toBeOnTheScreen();
    alert.mockRestore();
  });

  it('keeps sets on each day when switching between days', async () => {
    mockGetProgram.mockResolvedValue(seededProgram());

    await renderLoaded();

    await fireEvent.press(screen.getByLabelText('One more set of Squat on Day 1'));
    expect(screen.getByTestId('day-summary-headline')).toHaveTextContent('1 set · about 5 min');
    await fireEvent.press(screen.getByLabelText('One more set of Squat on Day 1'));
    await fireEvent.press(dayChip(2));
    expect(screen.getByTestId('day-sets-squat')).toHaveTextContent('0');
    await fireEvent.press(dayChip(1));

    expect(screen.getByTestId('day-sets-squat')).toHaveTextContent('2');
  });

  it('opens with three empty days when every saved day is empty', async () => {
    mockGetProgram.mockResolvedValue(seededProgram([{ exercises: [] }]));

    await renderLoaded();

    expect(dayChip(3)).toBeOnTheScreen();
  });

  it('offers no way to match the weekly target while nothing is placed', async () => {
    mockGetProgram.mockResolvedValue(seededProgram());

    await renderLoaded();

    expect(screen.getByTestId('day-status-squat')).toHaveTextContent('0 of 4 weekly sets placed · 4 left to place');
    expect(screen.queryByText(/Make weekly target/)).not.toBeOnTheScreen();
  });

  it('offers no way to remove the only day', async () => {
    mockGetProgram.mockResolvedValue(seededProgram([{ exercises: [{ exerciseId: 'squat', sets: 4 }] }]));

    await renderLoaded();

    expect(screen.queryByLabelText('Remove Day 1')).not.toBeOnTheScreen();
  });

  it('stops offering Add day at seven days', async () => {
    mockGetProgram.mockResolvedValue(seededProgram([{ exercises: [{ exerciseId: 'squat', sets: 4 }] }]));

    await renderLoaded();

    for (let i = 0; i < 6; i += 1) {
      await fireEvent.press(screen.getByLabelText('Add day'));
    }

    expect(dayChip(7)).toBeOnTheScreen();
    expect(screen.queryByLabelText('Add day')).not.toBeOnTheScreen();
  });

  it('saves the days and any matched weekly targets, keeping the rest of the program, then goes back', async () => {
    mockGetProgram.mockResolvedValue(seededProgram());

    await renderLoaded();

    await fireEvent.press(screen.getByLabelText('One more set of Squat on Day 1'));
    await fireEvent.press(screen.getByLabelText("Make Squat's weekly target 1"));
    await fireEvent.press(dayChip(3));
    await fireEvent.press(screen.getByLabelText('One more set of Bench Press on Day 3'));
    await fireEvent.press(screen.getByLabelText('Save'));

    await waitFor(() => {
      expect(mockSaveProgram).toHaveBeenCalledWith(
        expect.objectContaining({
          exercises: [seededTarget({ exerciseId: 'bench-press', weeklySets: 6 }), seededTarget({ exerciseId: 'squat', weeklySets: 1 })],
          days: [
            { exercises: [{ exerciseId: 'squat', sets: 1 }] },
            { exercises: [] },
            { exercises: [{ exerciseId: 'bench-press', sets: 1 }] },
          ],
          warmupExerciseIds: ['arm_circles'],
        })
      );
    });
    expect(mockBack).toHaveBeenCalled();
  });

  it('saves no days when none has sets, so the program still reads as not split', async () => {
    mockGetProgram.mockResolvedValue(seededProgram());
    mockCanGoBack.mockReturnValue(false);

    await renderLoaded();

    await fireEvent.press(screen.getByLabelText('Save'));

    await waitFor(() => {
      expect(mockSaveProgram).toHaveBeenCalledWith(expect.objectContaining({ days: [] }));
    });
    expect(mockReplace).toHaveBeenCalledWith('/program');
  });

  it('asks for exercises first when there is no program', async () => {
    mockGetProgram.mockResolvedValue(null);

    await render(<DayPlanEditor />);

    await waitFor(() => {
      expect(
        screen.getByText('Add exercises to your program first, then split their weekly sets into days.')
      ).toBeOnTheScreen();
    });
    expect(screen.queryByLabelText('Save')).not.toBeOnTheScreen();
  });
});
