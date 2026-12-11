import AsyncStorage from '@react-native-async-storage/async-storage';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';

import WeeklyPlanEditor from './edit';
import type { Program, ProgramExerciseTarget } from '@/data/programStorage';

// The picker reads the saved gym; the program and calibrations are mocked below.
jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock')
);

const mockGetProgram = jest.fn<Promise<Program | null>, []>();
const mockSaveProgram = jest.fn<Promise<void>, [Program]>();
const mockReplace = jest.fn();
const mockBack = jest.fn();
// Whether the editor has a screen under it to go back to. False by default,
// as when the editor is opened directly; tests that cover the normal
// overview-then-editor path set it to true.
const mockCanGoBack = jest.fn(() => false);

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
  ],
}));

jest.mock('@/data/programStorage', () => ({
  getProgram: () => mockGetProgram(),
  saveProgram: (program: Program) => mockSaveProgram(program),
}));

const mockGetCalibration = jest.fn<Promise<null>, [string]>();
const mockIsCalibrated = jest.fn<Promise<boolean>, [string]>();

jest.mock('@/data/calibrationStorage', () => ({
  getCalibration: (id: string) => mockGetCalibration(id),
  isCalibrated: (id: string) => mockIsCalibrated(id),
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

function seededProgram(exercises: ProgramExerciseTarget[]): Program {
  return {
    exercises,
    days: [],
    warmupExerciseIds: [],
    updatedAt: '2026-01-01T00:00:00.000Z',
  };
}

describe('WeeklyPlanEditor (/program/edit)', () => {
  afterEach(async () => {
    await AsyncStorage.clear();
    mockGetProgram.mockReset();
    mockGetCalibration.mockReset();
    mockIsCalibrated.mockReset();
    mockSaveProgram.mockReset();
    mockReplace.mockClear();
    mockBack.mockClear();
    mockCanGoBack.mockReset();
    mockCanGoBack.mockReturnValue(false);
  });

  it('renders zero rows and an all-tier-1, 0% tier visualization for an empty starting pool', async () => {
    mockGetProgram.mockResolvedValue(null);

    await render(<WeeklyPlanEditor />);

    await waitFor(() => {
      expect(mockGetProgram).toHaveBeenCalled();
    });

    expect(screen.queryAllByTestId(/^program-exercise-row-/)).toHaveLength(0);

    const fill = StyleSheet.flatten(screen.getByTestId('tier-fill-chest').props.style);
    expect(fill.width).toBe('0%');
  });

  it('renders a row per pool entry with its resolved name, weekly target, reps, weight, and rest, and computes matching tier bars', async () => {
    mockGetProgram.mockResolvedValue(
      seededProgram([
        seededTarget({ exerciseId: 'bench-press', weeklySets: 6, reps: 8, weight: 135, restSeconds: 120 }),
      ])
    );

    await render(<WeeklyPlanEditor />);

    await waitFor(() => {
      expect(screen.getByText('Bench Press')).toBeOnTheScreen();
    });

    expect(screen.getByText(/6 sets\/wk/)).toBeOnTheScreen();
    expect(screen.getByText(/8 reps/)).toBeOnTheScreen();
    expect(screen.getByText(/135 lbs/)).toBeOnTheScreen();
    expect(screen.getByText(/120s rest/)).toBeOnTheScreen();

    // 6 direct sets on chest: effective(3) = 6 clears tier 3's own
    // threshold, so chest advances into tier 4 and settles at
    // fillFraction 6/8 = 0.75 (spec.md section 3's sequential-advancement
    // rule and worked example).
    const fill = StyleSheet.flatten(screen.getByTestId('tier-fill-chest').props.style);
    expect(fill.width).toBe('75%');
  });

  it('removes a row from the render and updates the tier visualization when its remove action is pressed', async () => {
    mockGetProgram.mockResolvedValue(seededProgram([seededTarget({ exerciseId: 'bench-press', weeklySets: 6 })]));

    await render(<WeeklyPlanEditor />);

    await waitFor(() => {
      expect(screen.getByText('Bench Press')).toBeOnTheScreen();
    });

    await fireEvent.press(screen.getByLabelText('Remove Bench Press'));

    expect(screen.queryByText('Bench Press')).not.toBeOnTheScreen();
    expect(screen.queryAllByTestId(/^program-exercise-row-/)).toHaveLength(0);

    const fill = StyleSheet.flatten(screen.getByTestId('tier-fill-chest').props.style);
    expect(fill.width).toBe('0%');
  });

  it('selecting an existing pool entry opens the form pre-filled with its current weekly target/reps/weight/rest', async () => {
    mockGetProgram.mockResolvedValue(
      seededProgram([seededTarget({ exerciseId: 'bench-press', weeklySets: 6, reps: 8, weight: 135, restSeconds: 120 })])
    );

    await render(<WeeklyPlanEditor />);

    await waitFor(() => {
      expect(screen.getByText('Bench Press')).toBeOnTheScreen();
    });

    await fireEvent.press(screen.getByLabelText('Edit Bench Press'));

    expect(screen.getByLabelText('Weekly sets').props.value).toBe('6');
    expect(screen.getByLabelText('Reps').props.value).toBe('8');
    expect(screen.getByLabelText('Weight (lbs)').props.value).toBe('135');
    expect(screen.getByLabelText('Rest (seconds)').props.value).toBe('120');
    // Edited from the entry's own already-confirmed values, not calibration.
    expect(mockGetCalibration).not.toHaveBeenCalled();
  });

  it("computes the live proposal overlay against the pool excluding this entry's own current contribution, so it isn't double-counted", async () => {
    mockGetProgram.mockResolvedValue(seededProgram([seededTarget({ exerciseId: 'bench-press', weeklySets: 6 })]));

    await render(<WeeklyPlanEditor />);

    await waitFor(() => {
      expect(screen.getByText('Bench Press')).toBeOnTheScreen();
    });

    await fireEvent.press(screen.getByLabelText('Edit Bench Press'));

    // If the entry's own confirmed 6 sets were left in the baseline as well
    // as proposed on top, chest would show its confirmed 75% solid fill
    // plus a hatch on top of that — double-counting this entry's own
    // contribution. Excluding it from the baseline instead leaves the
    // solid fill empty, with the full in-progress value rendered purely as
    // the proposed extension.
    const fill = StyleSheet.flatten(screen.getByTestId('tier-fill-chest').props.style);
    expect(fill.width).toBe('0%');
    expect(screen.getByTestId('tier-proposed-chest')).toBeOnTheScreen();
  });

  it('confirming a changed value updates that entry in place with no duplicate', async () => {
    mockGetProgram.mockResolvedValue(seededProgram([seededTarget({ exerciseId: 'bench-press', weeklySets: 6 })]));

    await render(<WeeklyPlanEditor />);

    await waitFor(() => {
      expect(screen.getByText('Bench Press')).toBeOnTheScreen();
    });

    await fireEvent.press(screen.getByLabelText('Edit Bench Press'));
    await fireEvent.changeText(screen.getByLabelText('Weekly sets'), '2');
    await fireEvent.press(screen.getByText('Confirm'));

    await waitFor(() => {
      expect(screen.getByText(/2 sets\/wk/)).toBeOnTheScreen();
    });

    expect(screen.queryAllByTestId(/^program-exercise-row-/)).toHaveLength(1);
    expect(screen.queryByTestId('tier-proposed-chest')).not.toBeOnTheScreen();

    // 2 direct sets on chest settles at tier 2, fillFraction 2/4 = 0.5 (same
    // worked example as the add-flow test above).
    const fill = StyleSheet.flatten(screen.getByTestId('tier-fill-chest').props.style);
    expect(fill.width).toBe('50%');
  });

  it('canceling an edit leaves the original pool entry untouched', async () => {
    mockGetProgram.mockResolvedValue(seededProgram([seededTarget({ exerciseId: 'bench-press', weeklySets: 6 })]));

    await render(<WeeklyPlanEditor />);

    await waitFor(() => {
      expect(screen.getByText('Bench Press')).toBeOnTheScreen();
    });

    await fireEvent.press(screen.getByLabelText('Edit Bench Press'));
    await fireEvent.changeText(screen.getByLabelText('Weekly sets'), '2');
    await fireEvent.press(screen.getByText('Cancel'));

    expect(screen.getByText(/6 sets\/wk/)).toBeOnTheScreen();
    expect(screen.queryAllByTestId(/^program-exercise-row-/)).toHaveLength(1);
    expect(screen.queryByTestId('tier-proposed-chest')).not.toBeOnTheScreen();

    const fill = StyleSheet.flatten(screen.getByTestId('tier-fill-chest').props.style);
    expect(fill.width).toBe('75%');
  });

  it('adds a new exercise to the pool via the picker + form, showing a live proposal overlay before Confirm', async () => {
    mockGetProgram.mockResolvedValue(null);
    mockGetCalibration.mockResolvedValue(null);
    mockIsCalibrated.mockResolvedValue(false);

    await render(<WeeklyPlanEditor />);

    await waitFor(() => {
      expect(mockGetProgram).toHaveBeenCalled();
    });

    await fireEvent.press(screen.getByLabelText('Add exercise'));

    await waitFor(() => {
      expect(screen.getByTestId('exercise-card-bench-press')).toBeOnTheScreen();
    });

    await fireEvent.press(screen.getByTestId('exercise-card-bench-press'));

    await waitFor(() => {
      expect(mockGetCalibration).toHaveBeenCalledWith('bench-press');
    });

    // Nothing entered yet — no proposal to show.
    expect(screen.queryByTestId('tier-proposed-chest')).not.toBeOnTheScreen();

    await fireEvent.changeText(screen.getByLabelText('Weekly sets'), '2');

    // The pool is still empty (nothing confirmed), so this is purely the
    // hatched preview of what 2 sets on chest/triceps would do.
    expect(screen.getByTestId('tier-proposed-chest')).toBeOnTheScreen();

    await fireEvent.press(screen.getByText('Confirm'));

    await waitFor(() => {
      expect(screen.getByText('Bench Press')).toBeOnTheScreen();
    });

    expect(screen.getByText(/2 sets\/wk/)).toBeOnTheScreen();
    // Confirmed — the overlay clears and the pool's own tier bar takes over.
    expect(screen.queryByTestId('tier-proposed-chest')).not.toBeOnTheScreen();

    // 2 direct sets on chest: effective(1) = 2 clears tier 1's own threshold
    // of 2, advancing to tier 2, where effective(2) = 2 falls short of tier
    // 2's threshold of 4 — settles at fillFraction 2/4 = 0.5.
    const fill = StyleSheet.flatten(screen.getByTestId('tier-fill-chest').props.style);
    expect(fill.width).toBe('50%');
  });

  it('cancels the add flow with no pool change, clearing the proposal overlay', async () => {
    mockGetProgram.mockResolvedValue(null);
    mockGetCalibration.mockResolvedValue(null);
    mockIsCalibrated.mockResolvedValue(false);

    await render(<WeeklyPlanEditor />);

    await waitFor(() => {
      expect(mockGetProgram).toHaveBeenCalled();
    });

    await fireEvent.press(screen.getByLabelText('Add exercise'));

    await waitFor(() => {
      expect(screen.getByTestId('exercise-card-bench-press')).toBeOnTheScreen();
    });

    await fireEvent.press(screen.getByTestId('exercise-card-bench-press'));

    await waitFor(() => {
      expect(mockGetCalibration).toHaveBeenCalledWith('bench-press');
    });

    await fireEvent.changeText(screen.getByLabelText('Weekly sets'), '2');
    expect(screen.getByTestId('tier-proposed-chest')).toBeOnTheScreen();

    await fireEvent.press(screen.getByText('Cancel'));

    expect(screen.queryByText('Bench Press')).not.toBeOnTheScreen();
    expect(screen.queryAllByTestId(/^program-exercise-row-/)).toHaveLength(0);
    expect(screen.queryByTestId('tier-proposed-chest')).not.toBeOnTheScreen();
    // Back to the pool view, ready to add again.
    expect(screen.getByLabelText('Add exercise')).toBeOnTheScreen();

    const fill = StyleSheet.flatten(screen.getByTestId('tier-fill-chest').props.style);
    expect(fill.width).toBe('0%');
  });

  it('lists a previously-saved warmup selection and shows it on the warmup page', async () => {
    mockGetProgram.mockResolvedValue({
      ...seededProgram([]),
      warmupExerciseIds: ['hip_circles'],
    });

    await render(<WeeklyPlanEditor />);

    await waitFor(() => {
      expect(screen.getByText('Hip Circles / Leg Swings')).toBeOnTheScreen();
    });
    expect(screen.queryByText('No warmup chosen yet.')).not.toBeOnTheScreen();
    // The pool view lists the chosen warmups only, with no toggles.
    expect(screen.queryByLabelText('Hip Circles / Leg Swings')).not.toBeOnTheScreen();
    expect(screen.queryByText('Cat-Cow')).not.toBeOnTheScreen();

    await fireEvent.press(screen.getByLabelText('Change warmups'));

    expect(screen.getByText('Choose warmups')).toBeOnTheScreen();
    // The page scrolls on its own, outside the editor's scrolling page.
    expect(screen.getByTestId('warmup-picker-scroll')).toBeOnTheScreen();
    expect(screen.queryByTestId('program-editor-scroll')).not.toBeOnTheScreen();
    expect(screen.getByLabelText('Hip Circles / Leg Swings').props.value).toBe(true);
    expect(screen.getByLabelText('Arm Circles').props.value).toBe(false);
    // Warmups don't count toward the muscle group bars, so the page leaves them out.
    expect(screen.queryByTestId('tier-fill-chest')).not.toBeOnTheScreen();
  });

  it('shows no warmup toggles in the pool view when none are chosen', async () => {
    mockGetProgram.mockResolvedValue(null);

    await render(<WeeklyPlanEditor />);

    await waitFor(() => {
      expect(mockGetProgram).toHaveBeenCalled();
    });

    expect(screen.getByText('No warmup chosen yet.')).toBeOnTheScreen();
    expect(screen.getByLabelText('Choose warmups')).toBeOnTheScreen();
    expect(screen.queryByLabelText('Cat-Cow')).not.toBeOnTheScreen();
    expect(screen.queryByText('Cat-Cow')).not.toBeOnTheScreen();
  });

  it('selects and deselects warmups on the warmup page, and lists the chosen ones in menu order', async () => {
    mockGetProgram.mockResolvedValue(null);

    await render(<WeeklyPlanEditor />);

    await waitFor(() => {
      expect(mockGetProgram).toHaveBeenCalled();
    });

    await fireEvent.press(screen.getByLabelText('Choose warmups'));
    await fireEvent(screen.getByLabelText('Cat-Cow'), 'valueChange', true);
    await fireEvent(screen.getByLabelText('Arm Circles'), 'valueChange', true);
    await fireEvent(screen.getByLabelText('Bodyweight Squats'), 'valueChange', true);
    expect(screen.getByLabelText('Bodyweight Squats').props.value).toBe(true);
    await fireEvent(screen.getByLabelText('Bodyweight Squats'), 'valueChange', false);
    expect(screen.getByLabelText('Bodyweight Squats').props.value).toBe(false);

    await fireEvent.press(screen.getByLabelText('Done'));

    expect(screen.getByLabelText('Add exercise')).toBeOnTheScreen();
    expect(screen.getByLabelText('Change warmups')).toBeOnTheScreen();
    expect(screen.queryByText('Bodyweight Squats')).not.toBeOnTheScreen();
    // Arm Circles comes before Cat-Cow in the warmup menu, so it's listed
    // first even though Cat-Cow was turned on first.
    const listed = screen.getAllByText(/^(Arm Circles|Cat-Cow)$/).map((node) => node.props.children);
    expect(listed).toEqual(['Arm Circles', 'Cat-Cow']);
  });

  it('keeps unsaved exercises while warmups are chosen, and Save stores both', async () => {
    mockGetProgram.mockResolvedValue(null);
    mockGetCalibration.mockResolvedValue(null);
    mockIsCalibrated.mockResolvedValue(false);
    mockSaveProgram.mockResolvedValue(undefined);

    await render(<WeeklyPlanEditor />);

    await waitFor(() => {
      expect(mockGetProgram).toHaveBeenCalled();
    });

    await fireEvent.press(screen.getByLabelText('Add exercise'));

    await waitFor(() => {
      expect(screen.getByTestId('exercise-card-bench-press')).toBeOnTheScreen();
    });

    await fireEvent.press(screen.getByTestId('exercise-card-bench-press'));

    await waitFor(() => {
      expect(mockGetCalibration).toHaveBeenCalledWith('bench-press');
    });

    await fireEvent.changeText(screen.getByLabelText('Weekly sets'), '2');
    await fireEvent.press(screen.getByText('Confirm'));

    await waitFor(() => {
      expect(screen.getByText(/2 sets\/wk/)).toBeOnTheScreen();
    });

    await fireEvent.press(screen.getByLabelText('Choose warmups'));
    await fireEvent(screen.getByLabelText('Cat-Cow'), 'valueChange', true);
    await fireEvent.press(screen.getByLabelText('Done'));

    expect(screen.getByText('Bench Press')).toBeOnTheScreen();
    expect(screen.getByText(/2 sets\/wk/)).toBeOnTheScreen();
    expect(screen.getByText('Cat-Cow')).toBeOnTheScreen();

    await fireEvent.press(screen.getByText('Save'));

    await waitFor(() => {
      expect(mockSaveProgram).toHaveBeenCalledWith(
        expect.objectContaining({
          exercises: [
            {
              exerciseId: 'bench-press',
              weeklySets: 2,
              reps: null,
              weight: null,
              restSeconds: 90,
            },
          ],
          warmupExerciseIds: ['cat_cow'],
        })
      );
    });

    expect(mockReplace).toHaveBeenCalledWith('/program');
  });

  it('Save persists an empty pool and empty warmup selection with no validation gate', async () => {
    mockGetProgram.mockResolvedValue(null);
    mockSaveProgram.mockResolvedValue(undefined);

    await render(<WeeklyPlanEditor />);

    await waitFor(() => {
      expect(mockGetProgram).toHaveBeenCalled();
    });

    await fireEvent.press(screen.getByText('Save'));

    await waitFor(() => {
      expect(mockSaveProgram).toHaveBeenCalledWith(
        expect.objectContaining({ exercises: [], warmupExerciseIds: [] })
      );
    });

    expect(mockReplace).toHaveBeenCalledWith('/program');
  });

  it('Save goes back to the overview it came from instead of stacking a new one', async () => {
    mockGetProgram.mockResolvedValue(null);
    mockSaveProgram.mockResolvedValue(undefined);
    mockCanGoBack.mockReturnValue(true);

    await render(<WeeklyPlanEditor />);

    await waitFor(() => {
      expect(mockGetProgram).toHaveBeenCalled();
    });

    await fireEvent.press(screen.getByText('Save'));

    await waitFor(() => {
      expect(mockBack).toHaveBeenCalledTimes(1);
    });
    expect(mockSaveProgram).toHaveBeenCalled();
    expect(mockReplace).not.toHaveBeenCalled();
  });

  it('Cancel in the picker returns to the pool view without changing the pool', async () => {
    mockGetProgram.mockResolvedValue(seededProgram([seededTarget({ exerciseId: 'bench-press', weeklySets: 6 })]));
    mockIsCalibrated.mockResolvedValue(false);

    await render(<WeeklyPlanEditor />);

    await waitFor(() => {
      expect(screen.getByText('Bench Press')).toBeOnTheScreen();
    });

    await fireEvent.press(screen.getByLabelText('Add exercise'));

    await waitFor(() => {
      expect(screen.getByTestId('exercise-card-bench-press')).toBeOnTheScreen();
    });

    await fireEvent.press(screen.getByRole('button', { name: 'Cancel' }));

    expect(screen.queryByTestId('exercise-card-bench-press')).not.toBeOnTheScreen();
    expect(screen.getByLabelText('Add exercise')).toBeOnTheScreen();
    expect(screen.queryAllByTestId(/^program-exercise-row-/)).toHaveLength(1);
    expect(screen.getByText(/6 sets\/wk/)).toBeOnTheScreen();
  });

  it('starts the picker with cleared filters each time it opens', async () => {
    mockGetProgram.mockResolvedValue(null);
    mockIsCalibrated.mockResolvedValue(false);

    await render(<WeeklyPlanEditor />);

    await waitFor(() => {
      expect(mockGetProgram).toHaveBeenCalled();
    });

    await fireEvent.press(screen.getByLabelText('Add exercise'));
    await waitFor(() => {
      expect(screen.getByLabelText('Search exercises')).toBeOnTheScreen();
    });
    await fireEvent.changeText(screen.getByLabelText('Search exercises'), 'bench');
    await fireEvent(screen.getByLabelText('Calibrated only'), 'valueChange', true);
    expect(screen.getByLabelText('Calibrated only').props.value).toBe(true);
    await fireEvent.press(screen.getByRole('button', { name: 'Cancel' }));

    await fireEvent.press(screen.getByLabelText('Add exercise'));
    await waitFor(() => {
      expect(screen.getByLabelText('Search exercises')).toBeOnTheScreen();
    });

    expect(screen.getByLabelText('Search exercises').props.value).toBe('');
    expect(screen.getByLabelText('Calibrated only').props.value).toBe(false);
  });

  it('picking an exercise already in the pool opens its edit form, and confirming keeps a single entry', async () => {
    mockGetProgram.mockResolvedValue(
      seededProgram([seededTarget({ exerciseId: 'bench-press', weeklySets: 6, reps: 8, weight: 135, restSeconds: 120 })])
    );
    mockIsCalibrated.mockResolvedValue(false);
    mockSaveProgram.mockResolvedValue(undefined);

    await render(<WeeklyPlanEditor />);

    await waitFor(() => {
      expect(screen.getByText('Bench Press')).toBeOnTheScreen();
    });

    await fireEvent.press(screen.getByLabelText('Add exercise'));

    await waitFor(() => {
      expect(screen.getByTestId('exercise-card-bench-press')).toBeOnTheScreen();
    });
    expect(within(screen.getByTestId('exercise-card-bench-press')).getByText('In program')).toBeOnTheScreen();

    await fireEvent.press(screen.getByTestId('exercise-card-bench-press'));

    // The existing entry's own numbers, not a blank add form.
    expect(screen.getByLabelText('Weekly sets').props.value).toBe('6');
    expect(screen.getByLabelText('Reps').props.value).toBe('8');
    expect(screen.getByLabelText('Weight (lbs)').props.value).toBe('135');
    expect(screen.getByLabelText('Rest (seconds)').props.value).toBe('120');

    await fireEvent.changeText(screen.getByLabelText('Weekly sets'), '3');
    await fireEvent.press(screen.getByText('Confirm'));

    await waitFor(() => {
      expect(screen.getByText(/3 sets\/wk/)).toBeOnTheScreen();
    });
    expect(screen.queryAllByTestId(/^program-exercise-row-/)).toHaveLength(1);

    await fireEvent.press(screen.getByText('Save'));

    await waitFor(() => {
      expect(mockSaveProgram).toHaveBeenCalledWith(
        expect.objectContaining({
          exercises: [{ exerciseId: 'bench-press', weeklySets: 3, reps: 8, weight: 135, restSeconds: 120 }],
        })
      );
    });
  });

  describe('closing the keyboard and scrolling (issue #5)', () => {
    function expectKeyboardFriendlyScroll() {
      const scroll = screen.getByTestId('program-editor-scroll');
      // A tap outside the fields closes the keyboard, while buttons still get the tap.
      expect(scroll.props.keyboardShouldPersistTaps).toBe('handled');
      // Dragging the page closes the keyboard.
      expect(scroll.props.keyboardDismissMode).toBe('on-drag');
      // The keyboard's height is added to the scrollable area, so Confirm can be reached.
      expect(scroll.props.automaticallyAdjustKeyboardInsets).toBe(true);
      return scroll;
    }

    it('puts the pool view, down to Save, in a scroll view', async () => {
      mockGetProgram.mockResolvedValue(seededProgram([seededTarget({ exerciseId: 'bench-press' })]));

      await render(<WeeklyPlanEditor />);

      await waitFor(() => {
        expect(screen.getByText('Bench Press')).toBeOnTheScreen();
      });

      const scroll = expectKeyboardFriendlyScroll();
      expect(within(scroll).getByLabelText('Save')).toBeOnTheScreen();
      expect(within(scroll).getByText('Bench Press')).toBeOnTheScreen();
      // The tier summary is pinned above the scrolling page, so it stays in view.
      expect(screen.getByTestId('tier-fill-chest')).toBeOnTheScreen();
      expect(within(scroll).queryByTestId('tier-fill-chest')).not.toBeOnTheScreen();
    });

    it('puts the weekly target form and its Confirm in the same scroll view', async () => {
      mockGetProgram.mockResolvedValue(seededProgram([seededTarget({ exerciseId: 'bench-press' })]));

      await render(<WeeklyPlanEditor />);

      await waitFor(() => {
        expect(screen.getByText('Bench Press')).toBeOnTheScreen();
      });

      await fireEvent.press(screen.getByLabelText('Edit Bench Press'));

      const scroll = expectKeyboardFriendlyScroll();
      expect(within(scroll).getByLabelText('Weekly sets')).toBeOnTheScreen();
      expect(within(scroll).getByLabelText('Confirm')).toBeOnTheScreen();
    });

    it('puts the add form in the scroll view too, with the tier summary and its overlay pinned above it', async () => {
      mockGetProgram.mockResolvedValue(null);
      mockGetCalibration.mockResolvedValue(null);
      mockIsCalibrated.mockResolvedValue(false);

      await render(<WeeklyPlanEditor />);

      await waitFor(() => {
        expect(mockGetProgram).toHaveBeenCalled();
      });

      await fireEvent.press(screen.getByLabelText('Add exercise'));
      await waitFor(() => {
        expect(screen.getByTestId('exercise-card-bench-press')).toBeOnTheScreen();
      });
      await fireEvent.press(screen.getByTestId('exercise-card-bench-press'));
      await waitFor(() => {
        expect(mockGetCalibration).toHaveBeenCalledWith('bench-press');
      });

      const scroll = expectKeyboardFriendlyScroll();
      expect(within(scroll).getByLabelText('Weekly sets')).toBeOnTheScreen();
      expect(within(scroll).getByLabelText('Confirm')).toBeOnTheScreen();

      await fireEvent.changeText(screen.getByLabelText('Weekly sets'), '2');
      expect(screen.getByTestId('tier-proposed-chest')).toBeOnTheScreen();
      expect(within(scroll).queryByTestId('tier-proposed-chest')).not.toBeOnTheScreen();
    });

    it('leaves the picker out of the scroll view, since its list scrolls on its own', async () => {
      mockGetProgram.mockResolvedValue(null);
      mockIsCalibrated.mockResolvedValue(false);

      await render(<WeeklyPlanEditor />);

      await waitFor(() => {
        expect(mockGetProgram).toHaveBeenCalled();
      });

      await fireEvent.press(screen.getByLabelText('Add exercise'));

      await waitFor(() => {
        expect(screen.getByTestId('exercise-card-bench-press')).toBeOnTheScreen();
      });
      expect(screen.queryByTestId('program-editor-scroll')).not.toBeOnTheScreen();
    });
  });

  it('keeps the stored days on Save, taking a removed exercise off every day', async () => {
    mockGetProgram.mockResolvedValue({
      ...seededProgram([seededTarget({ exerciseId: 'bench-press', weeklySets: 6 }), seededTarget({ exerciseId: 'squat' })]),
      days: [
        { exercises: [{ exerciseId: 'bench-press', sets: 3 }, { exerciseId: 'squat', sets: 2 }] },
        { exercises: [{ exerciseId: 'bench-press', sets: 3 }] },
      ],
    });
    mockSaveProgram.mockResolvedValue(undefined);

    await render(<WeeklyPlanEditor />);

    await waitFor(() => {
      expect(screen.getByText('Bench Press')).toBeOnTheScreen();
    });

    // 'squat' isn't in this test's exercise database, so it has no row, but
    // removing Bench Press still has to leave squat's day entry alone.
    await fireEvent.press(screen.getByLabelText('Remove Bench Press'));
    await fireEvent.press(screen.getByText('Save'));

    await waitFor(() => {
      expect(mockSaveProgram).toHaveBeenCalledWith(
        expect.objectContaining({
          days: [{ exercises: [{ exerciseId: 'squat', sets: 2 }] }, { exercises: [] }],
        })
      );
    });
  });

  describe('muscle group drill-in', () => {
    async function openDrillIn() {
      await fireEvent.press(screen.getByRole('button', { name: 'Show muscle group details' }));
    }

    async function closeDrillIn() {
      await fireEvent.press(within(screen.getByTestId('muscle-group-drill-in')).getByRole('button', { name: 'Done' }));
    }

    it('opens from the add form showing only confirmed exercises, and closing it keeps the typed weekly sets and preview', async () => {
      mockGetProgram.mockResolvedValue(null);
      mockGetCalibration.mockResolvedValue(null);
      mockIsCalibrated.mockResolvedValue(false);

      await render(<WeeklyPlanEditor />);
      await waitFor(() => {
        expect(mockGetProgram).toHaveBeenCalled();
      });
      await fireEvent.press(screen.getByLabelText('Add exercise'));
      await waitFor(() => {
        expect(screen.getByTestId('exercise-card-bench-press')).toBeOnTheScreen();
      });
      await fireEvent.press(screen.getByTestId('exercise-card-bench-press'));
      await waitFor(() => {
        expect(mockGetCalibration).toHaveBeenCalledWith('bench-press');
      });
      await fireEvent.changeText(screen.getByLabelText('Weekly sets'), '4');

      await openDrillIn();

      // The 4 typed sets aren't confirmed, so the program still has nothing for chest.
      expect(
        within(screen.getByTestId('drill-in-row-chest')).getByText('Nothing in your program works this yet.')
      ).toBeOnTheScreen();
      expect(screen.getByText('12 muscle groups have no sets yet.')).toBeOnTheScreen();

      await closeDrillIn();

      expect(screen.queryAllByTestId(/^drill-in-row-/)).toHaveLength(0);
      expect(screen.getByTestId('weekly-target-form-bench-press')).toBeOnTheScreen();
      expect(screen.getByLabelText('Weekly sets').props.value).toBe('4');
      expect(screen.getByTestId('tier-proposed-chest')).toBeOnTheScreen();
    });

    it('shows an exercise being edited at its confirmed weekly sets, not the value being typed', async () => {
      mockGetProgram.mockResolvedValue(seededProgram([seededTarget({ exerciseId: 'bench-press', weeklySets: 6 })]));

      await render(<WeeklyPlanEditor />);
      await waitFor(() => {
        expect(screen.getByText('Bench Press')).toBeOnTheScreen();
      });
      await fireEvent.press(screen.getByLabelText('Edit Bench Press'));
      await fireEvent.changeText(screen.getByLabelText('Weekly sets'), '2');

      await openDrillIn();

      const chestRow = within(screen.getByTestId('drill-in-row-chest'));
      expect(chestRow.getByText('Bench Press · 6 sets/wk')).toBeOnTheScreen();
      expect(chestRow.queryByText('Bench Press · 2 sets/wk')).not.toBeOnTheScreen();

      await closeDrillIn();

      expect(screen.getByLabelText('Weekly sets').props.value).toBe('2');
    });

    it('opens from the pool view with the whole pool', async () => {
      mockGetProgram.mockResolvedValue(seededProgram([seededTarget({ exerciseId: 'bench-press', weeklySets: 6 })]));

      await render(<WeeklyPlanEditor />);
      await waitFor(() => {
        expect(screen.getByText('Bench Press')).toBeOnTheScreen();
      });

      await openDrillIn();

      expect(within(screen.getByTestId('drill-in-row-triceps')).getByText('Bench Press · 6 sets/wk · indirect')).toBeOnTheScreen();

      await closeDrillIn();

      expect(screen.getByLabelText('Add exercise')).toBeOnTheScreen();
    });

    it('opens from the picker, and closing it leaves the picker open', async () => {
      mockGetProgram.mockResolvedValue(null);
      mockIsCalibrated.mockResolvedValue(false);

      await render(<WeeklyPlanEditor />);
      await waitFor(() => {
        expect(mockGetProgram).toHaveBeenCalled();
      });
      await fireEvent.press(screen.getByLabelText('Add exercise'));
      await waitFor(() => {
        expect(screen.getByTestId('exercise-card-bench-press')).toBeOnTheScreen();
      });

      await openDrillIn();

      expect(screen.getAllByTestId(/^drill-in-row-/)).toHaveLength(12);

      await closeDrillIn();

      expect(screen.queryAllByTestId(/^drill-in-row-/)).toHaveLength(0);
      expect(screen.getByTestId('exercise-card-bench-press')).toBeOnTheScreen();
      expect(screen.getByLabelText('Search exercises')).toBeOnTheScreen();
    });
  });

  describe('my gym', () => {
    async function storeGym(equipment: string[]) {
      await AsyncStorage.setItem('gym', JSON.stringify({ equipment, updatedAt: '2026-12-11T00:00:00.000Z' }));
    }

    it("keeps a program exercise the gym can't do in the pool, while the picker leaves it out until My gym only is off", async () => {
      mockGetProgram.mockResolvedValue(seededProgram([seededTarget({ exerciseId: 'bench-press', weeklySets: 6 })]));
      mockIsCalibrated.mockResolvedValue(false);
      // Nothing ticked: only exercises that need no gear, and Bench Press needs a barbell.
      await storeGym([]);

      await render(<WeeklyPlanEditor />);

      await waitFor(() => {
        expect(screen.getByText('Bench Press')).toBeOnTheScreen();
      });
      expect(screen.queryAllByTestId(/^program-exercise-row-/)).toHaveLength(1);

      await fireEvent.press(screen.getByLabelText('Add exercise'));
      await waitFor(() => {
        expect(screen.getByLabelText('My gym only')).toBeOnTheScreen();
      });

      expect(screen.queryByTestId('exercise-card-bench-press')).not.toBeOnTheScreen();

      await fireEvent(screen.getByLabelText('My gym only'), 'valueChange', false);

      expect(screen.getByTestId('exercise-card-bench-press')).toBeOnTheScreen();
    });

    it('starts the picker with My gym only on each time it opens', async () => {
      mockGetProgram.mockResolvedValue(null);
      mockIsCalibrated.mockResolvedValue(false);
      await storeGym(['barbell']);

      await render(<WeeklyPlanEditor />);

      await waitFor(() => {
        expect(mockGetProgram).toHaveBeenCalled();
      });

      await fireEvent.press(screen.getByLabelText('Add exercise'));
      await waitFor(() => {
        expect(screen.getByLabelText('My gym only')).toBeOnTheScreen();
      });
      await fireEvent(screen.getByLabelText('My gym only'), 'valueChange', false);
      expect(screen.getByLabelText('My gym only').props.value).toBe(false);
      await fireEvent.press(screen.getByRole('button', { name: 'Cancel' }));

      await fireEvent.press(screen.getByLabelText('Add exercise'));
      await waitFor(() => {
        expect(screen.getByLabelText('My gym only')).toBeOnTheScreen();
      });

      expect(screen.getByLabelText('My gym only').props.value).toBe(true);
    });
  });
});
