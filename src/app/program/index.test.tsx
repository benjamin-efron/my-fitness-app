import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';

import ProgramOverview from './index';
import type { Program, ProgramExerciseTarget } from '@/data/programStorage';

const mockGetProgram = jest.fn<Promise<Program | null>, []>();
const mockPush = jest.fn();

// Captures the overview's latest `useFocusEffect` callback so a test can
// simulate coming back to the still-mounted overview (for example after
// Save in the editor) without remounting it. Same approach as
// `src/app/calibrate/index.test.tsx`.
let mockRunFocusEffect: () => void = () => {};

jest.mock('expo-router', () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports -- inline require keeps this factory self-contained per Jest's module-mocking convention
  const ReactActual = require('react');
  return {
    router: { push: (...args: unknown[]) => mockPush(...args) },
    useFocusEffect: (effect: () => void | (() => void)) => {
      mockRunFocusEffect = () => {
        effect();
      };
      // Fires once for the initial focus on mount, like the real hook.
      ReactActual.useEffect(() => {
        effect();
      }, []);
    },
  };
});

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

const mockGetCalibrations = jest.fn<Promise<Map<string, unknown>>, [string[]]>(async () => new Map());

jest.mock('@/data/calibrationStorage', () => ({
  getCalibrations: (ids: string[]) => mockGetCalibrations(ids),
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

function seededProgram(
  exercises: ProgramExerciseTarget[],
  warmupExerciseIds: string[] = [],
  days: Program['days'] = []
): Program {
  return {
    exercises,
    days,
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

  it('shows the newly saved program when the overview comes back into view', async () => {
    mockGetProgram.mockResolvedValue(seededProgram([seededTarget({ exerciseId: 'bench-press', weeklySets: 6 })]));

    await render(<ProgramOverview />);

    await waitFor(() => {
      expect(screen.getByText(/6 sets\/wk/)).toBeOnTheScreen();
    });

    // The editor saved a new version while the overview stayed mounted underneath.
    mockGetProgram.mockResolvedValue(seededProgram([seededTarget({ exerciseId: 'bench-press', weeklySets: 2 })]));

    await act(async () => {
      mockRunFocusEffect();
    });

    await waitFor(() => {
      expect(screen.getByText(/2 sets\/wk/)).toBeOnTheScreen();
    });
    expect(screen.queryByText(/6 sets\/wk/)).not.toBeOnTheScreen();
  });

  it('shows exact set counts for a muscle group picked in the Set counts section', async () => {
    mockGetProgram.mockResolvedValue(seededProgram([seededTarget({ exerciseId: 'bench-press', weeklySets: 6 })]));

    await render(<ProgramOverview />);

    await waitFor(() => {
      expect(screen.getByText('Bench Press')).toBeOnTheScreen();
    });

    expect(screen.getByText('Set counts')).toBeOnTheScreen();

    await fireEvent.press(screen.getByRole('button', { name: 'Select Chest' }));

    // 6 direct chest sets: tier 4 with 6 effective sets, 2 short of tier 4's threshold of 8.
    expect(screen.getByTestId('detail-bar-chest')).toBeOnTheScreen();
    expect(screen.getByText('6 effective sets')).toBeOnTheScreen();
    expect(screen.getByText('2 to next tier')).toBeOnTheScreen();
  });

  it('opens the muscle group drill-in for the stored program when the tier summary is tapped, and closes it with Done', async () => {
    mockGetProgram.mockResolvedValue(seededProgram([seededTarget({ exerciseId: 'bench-press', weeklySets: 6 })]));

    await render(<ProgramOverview />);

    await waitFor(() => {
      expect(screen.getByText('Bench Press')).toBeOnTheScreen();
    });
    expect(screen.queryAllByTestId(/^drill-in-row-/)).toHaveLength(0);

    await fireEvent.press(screen.getByRole('button', { name: 'Show muscle group details' }));

    expect(screen.getAllByTestId(/^drill-in-row-/)).toHaveLength(12);
    expect(within(screen.getByTestId('drill-in-row-chest')).getByText('Bench Press · 6 sets/wk')).toBeOnTheScreen();

    await fireEvent.press(within(screen.getByTestId('muscle-group-drill-in')).getByRole('button', { name: 'Done' }));

    expect(screen.queryAllByTestId(/^drill-in-row-/)).toHaveLength(0);
    // The Set counts section is still there alongside it.
    expect(screen.getByText('Set counts')).toBeOnTheScreen();
  });

  describe('days', () => {
    it('says the program is not split yet when no day has sets, and offers Plan days', async () => {
      mockGetProgram.mockResolvedValue(seededProgram([seededTarget({ exerciseId: 'bench-press', weeklySets: 6 })]));

      await render(<ProgramOverview />);

      await waitFor(() => {
        expect(screen.getByText('Bench Press')).toBeOnTheScreen();
      });

      expect(screen.getByText('Not split into days yet.')).toBeOnTheScreen();
      expect(screen.queryByTestId('overview-day-1')).not.toBeOnTheScreen();

      await fireEvent.press(screen.getByLabelText('Plan days'));
      expect(mockPush).toHaveBeenCalledWith('/program/days');
    });

    it('lists each day with its sets, time and exercises', async () => {
      mockGetProgram.mockResolvedValue(
        seededProgram(
          [seededTarget({ exerciseId: 'bench-press', weeklySets: 6, reps: 10, restSeconds: 90 })],
          [],
          [{ exercises: [{ exerciseId: 'bench-press', sets: 4 }] }, { exercises: [{ exerciseId: 'bench-press', sets: 2 }] }]
        )
      );

      await render(<ProgramOverview />);

      await waitFor(() => {
        expect(screen.getByTestId('overview-day-2')).toBeOnTheScreen();
      });

      const dayOne = within(screen.getByTestId('overview-day-1'));
      expect(dayOne.getByText('Day 1')).toBeOnTheScreen();
      // Uncalibrated, 10 reps: 4 sets × (4 s/rep × 10 reps + 90 s rest) = 520 s, about 10 min.
      expect(dayOne.getByText('4 sets · about 10 min')).toBeOnTheScreen();
      expect(dayOne.getByText('Bench Press · 4 sets')).toBeOnTheScreen();
      expect(within(screen.getByTestId('overview-day-2')).getByText('Bench Press · 2 sets')).toBeOnTheScreen();
      expect(screen.queryByText('Not split into days yet.')).not.toBeOnTheScreen();
      // 4 + 2 matches the weekly target of 6.
      expect(screen.queryByTestId('overview-mismatches')).not.toBeOnTheScreen();
    });

    it("lists exercises whose days don't add up to the weekly target", async () => {
      mockGetProgram.mockResolvedValue(
        seededProgram(
          [seededTarget({ exerciseId: 'bench-press', weeklySets: 6 })],
          [],
          [{ exercises: [{ exerciseId: 'bench-press', sets: 4 }] }]
        )
      );

      await render(<ProgramOverview />);

      await waitFor(() => {
        expect(screen.getByTestId('overview-mismatches')).toBeOnTheScreen();
      });

      expect(screen.getByText('Bench Press: 4 of 6 sets placed')).toBeOnTheScreen();
    });

    it('says a day with nothing on it is empty', async () => {
      mockGetProgram.mockResolvedValue(
        seededProgram([seededTarget({ exerciseId: 'bench-press', weeklySets: 1 })], [], [
          { exercises: [{ exerciseId: 'bench-press', sets: 1 }] },
          { exercises: [] },
        ])
      );

      await render(<ProgramOverview />);

      await waitFor(() => {
        expect(screen.getByTestId('overview-day-2')).toBeOnTheScreen();
      });

      expect(within(screen.getByTestId('overview-day-1')).getByText('Bench Press · 1 set')).toBeOnTheScreen();
      expect(within(screen.getByTestId('overview-day-2')).getByText('Nothing on this day yet.')).toBeOnTheScreen();
    });

    it('counts a program whose days only hold unknown exercises as not split', async () => {
      mockGetProgram.mockResolvedValue(
        seededProgram([seededTarget({ exerciseId: 'not-in-database', weeklySets: 3 })], [], [
          { exercises: [{ exerciseId: 'not-in-database', sets: 3 }] },
        ])
      );

      await render(<ProgramOverview />);

      await waitFor(() => {
        expect(screen.getByText('Not split into days yet.')).toBeOnTheScreen();
      });
      expect(screen.queryByTestId('overview-day-1')).not.toBeOnTheScreen();
    });

    it('uses calibrations for the day times', async () => {
      mockGetProgram.mockResolvedValue(
        seededProgram([seededTarget({ exerciseId: 'bench-press', weeklySets: 4, reps: 10, restSeconds: 90 })], [], [
          { exercises: [{ exerciseId: 'bench-press', sets: 4 }] },
        ])
      );
      // 120 s for 10 reps: 4 × (120 s + 90 s rest) = 840 s, 14 min, shown as about 15.
      mockGetCalibrations.mockResolvedValueOnce(
        new Map([
          [
            'bench-press',
            {
              exerciseId: 'bench-press',
              repsCompleted: 10,
              weightUsed: 100,
              time: { kind: 'precise', seconds: 120 },
              effort: 3,
              notes: '',
              calibratedAt: '2026-01-01T00:00:00.000Z',
            },
          ],
        ])
      );

      await render(<ProgramOverview />);

      await waitFor(() => {
        expect(within(screen.getByTestId('overview-day-1')).getByText('4 sets · about 15 min')).toBeOnTheScreen();
      });
      expect(mockGetCalibrations).toHaveBeenCalledWith(['bench-press']);
    });
  });
});
