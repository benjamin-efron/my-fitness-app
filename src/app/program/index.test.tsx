import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';

import ProgramOverview from './index';
import type { Program, ProgramExerciseTarget } from '@/data/programStorage';

const mockGetProgram = jest.fn<Promise<Program | null>, []>();
const mockPush = jest.fn();

jest.mock('expo-router', () => ({
  router: { push: (...args: unknown[]) => mockPush(...args) },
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
  ],
}));

jest.mock('@/data/programStorage', () => ({
  getProgram: () => mockGetProgram(),
}));

function seededTarget(overrides: Partial<ProgramExerciseTarget> & { exerciseId: string }): ProgramExerciseTarget {
  return {
    weeklySets: 4,
    reps: 10,
    weight: 100,
    restSeconds: 90,
    ...overrides,
  };
}

function seededProgram(exercises: ProgramExerciseTarget[], warmupExerciseIds: string[] = []): Program {
  return {
    exercises,
    warmupExerciseIds,
    updatedAt: '2026-01-01T00:00:00.000Z',
  };
}

describe('ProgramOverview (/program)', () => {
  afterEach(() => {
    mockGetProgram.mockReset();
    mockPush.mockClear();
  });

  it('renders an empty state with a "Build your program" action when no program is saved', async () => {
    mockGetProgram.mockResolvedValue(null);

    await render(<ProgramOverview />);

    await waitFor(() => {
      expect(mockGetProgram).toHaveBeenCalled();
    });

    expect(screen.getByLabelText('Build your program')).toBeOnTheScreen();
    expect(screen.queryAllByTestId(/^program-exercise-row-/)).toHaveLength(0);
  });

  it('navigates to /program/edit with an empty starting pool when "Build your program" is pressed', async () => {
    mockGetProgram.mockResolvedValue(null);

    await render(<ProgramOverview />);

    await waitFor(() => {
      expect(screen.getByLabelText('Build your program')).toBeOnTheScreen();
    });

    await fireEvent.press(screen.getByLabelText('Build your program'));

    expect(mockPush).toHaveBeenCalledWith('/program/edit');
  });

  it('renders the tier visualization, exercise rows, and warmup selection for a saved program', async () => {
    mockGetProgram.mockResolvedValue(
      seededProgram(
        [seededTarget({ exerciseId: 'bench-press', weeklySets: 6, reps: 8, weight: 135, restSeconds: 120 })],
        ['cat_cow']
      )
    );

    await render(<ProgramOverview />);

    await waitFor(() => {
      expect(screen.getByText('Bench Press')).toBeOnTheScreen();
    });

    expect(screen.getByText(/6 sets\/wk/)).toBeOnTheScreen();
    expect(screen.getByText(/8 reps/)).toBeOnTheScreen();
    expect(screen.getByText(/135 lbs/)).toBeOnTheScreen();
    expect(screen.getByText(/120s rest/)).toBeOnTheScreen();

    // 6 direct sets on chest: effective(3) = 6 clears tier 3's own threshold,
    // advancing to tier 4, settling at fillFraction 6/8 = 0.75 — same worked
    // example as edit.test.tsx's equivalent case.
    const fill = StyleSheet.flatten(screen.getByTestId('tier-fill-chest').props.style);
    expect(fill.width).toBe('75%');

    // Only the saved warmup selection renders — not the full six-exercise menu.
    expect(screen.getByText('Cat-Cow')).toBeOnTheScreen();
    expect(screen.getByText('8-10 reps, ~30 seconds')).toBeOnTheScreen();
    expect(screen.queryByText('Arm Circles')).not.toBeOnTheScreen();
  });

  it('navigates to /program/edit when "Edit program" is pressed', async () => {
    mockGetProgram.mockResolvedValue(seededProgram([seededTarget({ exerciseId: 'bench-press', weeklySets: 6 })]));

    await render(<ProgramOverview />);

    await waitFor(() => {
      expect(screen.getByText('Bench Press')).toBeOnTheScreen();
    });

    await fireEvent.press(screen.getByLabelText('Edit program'));

    expect(mockPush).toHaveBeenCalledWith('/program/edit');
  });
});
