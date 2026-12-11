import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';

import WorkoutScreen from './index';
import { startOfWeek } from '@/data/history';
import type { Program, ProgramDay, ProgramExerciseTarget } from '@/data/programStorage';
import type { Workout, WorkoutExercise } from '@/data/workout';
import { getCurrentWorkout, getFinishedWorkouts } from '@/data/workoutStorage';

jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock')
);

const mockPush = jest.fn();
const mockBack = jest.fn();
const mockReplace = jest.fn();
const mockCanGoBack = jest.fn(() => true);

// Captures the latest callback the screen registers via `useFocusEffect`,
// so a test can simulate coming back to the screen (from the Day Plan, say)
// without remounting it, as in `calibrate/index.test.tsx`.
let mockRunFocusEffect: () => void = () => {};

jest.mock('expo-router', () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports -- inline require keeps this factory self-contained per Jest's module-mocking convention
  const ReactActual = require('react');
  return {
    router: {
      push: (...args: unknown[]) => mockPush(...args),
      back: () => mockBack(),
      replace: (...args: unknown[]) => mockReplace(...args),
      canGoBack: () => mockCanGoBack(),
    },
    useFocusEffect: (effect: () => void | (() => void)) => {
      mockRunFocusEffect = () => {
        effect();
      };
      ReactActual.useEffect(() => {
        effect();
      }, []);
    },
  };
});

jest.mock('@/data/exercises', () => ({
  loadExercises: () => [
    { id: 'bench-press', name: 'Bench Press', primaryMuscles: ['chest'], secondaryMuscles: ['triceps'], equipment: ['barbell'] },
    { id: 'squat', name: 'Squat', primaryMuscles: ['quads'], secondaryMuscles: ['glutes'], equipment: ['barbell'] },
    { id: 'pull-up', name: 'Pull-Up', primaryMuscles: ['lats'], secondaryMuscles: ['biceps'], equipment: ['pull_up_bar'] },
  ],
}));

const bench: ProgramExerciseTarget = { exerciseId: 'bench-press', weeklySets: 6, reps: 10, weight: 135, restSeconds: 90 };
const squat: ProgramExerciseTarget = { exerciseId: 'squat', weeklySets: 4, reps: 5, weight: 225, restSeconds: 120 };
const pullUp: ProgramExerciseTarget = { exerciseId: 'pull-up', weeklySets: 4, reps: null, weight: null, restSeconds: 90 };

/** Day 1: Bench Press 3 sets and Squat 2. Day 2: nothing. Day 3: Pull-Up 4. */
const splitDays: ProgramDay[] = [
  {
    exercises: [
      { exerciseId: 'bench-press', sets: 3 },
      { exerciseId: 'squat', sets: 2 },
    ],
  },
  { exercises: [] },
  { exercises: [{ exerciseId: 'pull-up', sets: 4 }] },
];

function seededProgram(days: ProgramDay[] = splitDays, exercises: ProgramExerciseTarget[] = [bench, squat, pullUp]): Program {
  return { exercises, days, warmupExerciseIds: [], updatedAt: '2026-01-01T00:00:00.000Z' };
}

async function storeProgram(program: Program) {
  await AsyncStorage.setItem('program', JSON.stringify(program));
}

function workoutExercise(overrides: Partial<WorkoutExercise> & { exerciseId: string; name: string }): WorkoutExercise {
  return { plannedSets: 3, plannedReps: 10, plannedWeight: 135, weight: 135, sets: [], ...overrides };
}

async function storeWorkout(workout: unknown) {
  await AsyncStorage.setItem('currentWorkout', JSON.stringify(workout));
}

async function renderPicker() {
  await render(<WorkoutScreen />);
  await waitFor(() => {
    expect(screen.getByText('Pick a day')).toBeOnTheScreen();
  });
}

async function renderWorkout() {
  await render(<WorkoutScreen />);
  await waitFor(() => {
    expect(screen.getByTestId('workout-progress')).toBeOnTheScreen();
  });
}

async function startDay(number: number) {
  await fireEvent.press(screen.getByLabelText(`Start Day ${number}`));
  await waitFor(() => {
    expect(screen.getByTestId('workout-progress')).toBeOnTheScreen();
  });
}

async function logReps(reps: number, name: string) {
  await fireEvent.press(screen.getByLabelText(`Log ${reps} reps of ${name}`));
}

describe('WorkoutScreen (/workout)', () => {
  beforeEach(() => {
    mockCanGoBack.mockReturnValue(true);
  });

  afterEach(async () => {
    // Waits for any save still queued by the test before wiping storage, so
    // it can't land in the next test.
    await getCurrentWorkout();
    await AsyncStorage.clear();
    jest.clearAllMocks();
  });

  describe('choosing a day', () => {
    it('offers Program Builder when no program is stored', async () => {
      await render(<WorkoutScreen />);

      await waitFor(() => {
        expect(screen.getByText('No program yet — build one to start a workout.')).toBeOnTheScreen();
      });
      await fireEvent.press(screen.getByLabelText('Program Builder'));

      expect(mockPush).toHaveBeenCalledWith('/program');
    });

    it('treats a program none of whose exercises are in the exercise database as no program', async () => {
      await storeProgram(
        seededProgram([], [{ exerciseId: 'retired-lift', weeklySets: 3, reps: 8, weight: 50, restSeconds: 90 }])
      );

      await render(<WorkoutScreen />);

      await waitFor(() => {
        expect(screen.getByText('No program yet — build one to start a workout.')).toBeOnTheScreen();
      });
    });

    it('treats a stored program that is not valid JSON as no program instead of crashing', async () => {
      await AsyncStorage.setItem('program', '{broken');

      await render(<WorkoutScreen />);

      await waitFor(() => {
        expect(screen.getByText('No program yet — build one to start a workout.')).toBeOnTheScreen();
      });
    });

    it('asks to split an unsplit program into days, and Plan days opens the Day Plan', async () => {
      await storeProgram(seededProgram([]));

      await render(<WorkoutScreen />);

      await waitFor(() => {
        expect(
          screen.getByText("Your program isn't split into days yet. Split it into days to start a workout.")
        ).toBeOnTheScreen();
      });
      expect(screen.queryByText('Pick a day')).not.toBeOnTheScreen();
      await fireEvent.press(screen.getByLabelText('Plan days'));

      expect(mockPush).toHaveBeenCalledWith('/program/days');
    });

    it('treats days holding only exercises missing from the exercise database as not split', async () => {
      await storeProgram(
        seededProgram(
          [{ exercises: [{ exerciseId: 'retired-lift', sets: 3 }] }],
          [bench, { exerciseId: 'retired-lift', weeklySets: 3, reps: 8, weight: 50, restSeconds: 90 }]
        )
      );

      await render(<WorkoutScreen />);

      await waitFor(() => {
        expect(
          screen.getByText("Your program isn't split into days yet. Split it into days to start a workout.")
        ).toBeOnTheScreen();
      });
    });

    it('shows the new days when coming back after planning them', async () => {
      await storeProgram(seededProgram([]));
      await render(<WorkoutScreen />);
      await waitFor(() => {
        expect(screen.getByLabelText('Plan days')).toBeOnTheScreen();
      });

      await storeProgram(seededProgram());
      await act(async () => {
        mockRunFocusEffect();
      });

      await waitFor(() => {
        expect(screen.getByLabelText('Start Day 1')).toBeOnTheScreen();
      });
      expect(screen.queryByLabelText('Plan days')).not.toBeOnTheScreen();
    });

    it("lists each day's total sets and exercises, and an empty day can't be started", async () => {
      await storeProgram(seededProgram());

      await renderPicker();

      expect(screen.getByText('Day 1')).toBeOnTheScreen();
      expect(screen.getByTestId('pick-day-total-1')).toHaveTextContent('5 sets');
      expect(screen.getByText('Bench Press · 3 sets')).toBeOnTheScreen();
      expect(screen.getByText('Squat · 2 sets')).toBeOnTheScreen();
      expect(screen.getByLabelText('Start Day 1')).toBeEnabled();
      expect(screen.getByLabelText('Start Day 2')).toHaveTextContent(/Nothing on this day\./);
      expect(screen.getByLabelText('Start Day 2')).toBeDisabled();
      expect(screen.getByTestId('pick-day-total-3')).toHaveTextContent('4 sets');
    });

    it('writes one set in the singular', async () => {
      await storeProgram(seededProgram([{ exercises: [{ exerciseId: 'squat', sets: 1 }] }]));

      await renderPicker();

      expect(screen.getByTestId('pick-day-total-1')).toHaveTextContent('1 set');
      expect(screen.getByText('Squat · 1 set')).toBeOnTheScreen();
    });
  });

  describe("choosing from this week's days", () => {
    /** A saved week, for this week unless told otherwise. */
    async function storeWeek(week: Record<string, unknown>, weekStart: Date = startOfWeek(new Date())) {
      await AsyncStorage.setItem(
        'week',
        JSON.stringify({ weekStart: weekStart.toISOString(), updatedAt: new Date().toISOString(), ...week })
      );
    }

    const lightDays: ProgramDay[] = [
      {
        exercises: [
          { exerciseId: 'bench-press', sets: 4 },
          { exerciseId: 'pull-up', sets: 2 },
        ],
      },
    ];

    it("shows a light week's sessions instead of the program's days, and starts one with the week's sets", async () => {
      await storeProgram(seededProgram());
      await storeWeek({ kind: 'light', days: lightDays, sessions: 1 });

      await renderPicker();

      expect(screen.getByTestId('pick-day-week')).toHaveTextContent('Light week: 1 session');
      expect(screen.getByTestId('pick-day-total-1')).toHaveTextContent('6 sets');
      expect(screen.getByText('Bench Press · 4 sets')).toBeOnTheScreen();
      expect(screen.getByText('Pull-Up · 2 sets')).toBeOnTheScreen();
      expect(screen.queryByText('Squat · 2 sets')).not.toBeOnTheScreen();
      expect(screen.queryByLabelText('Start Day 2')).not.toBeOnTheScreen();

      await startDay(1);

      const saved = await getCurrentWorkout();
      expect(saved?.dayNumber).toBe(1);
      expect(saved?.exercises).toEqual([
        {
          exerciseId: 'bench-press',
          name: 'Bench Press',
          plannedSets: 4,
          plannedReps: 10,
          plannedWeight: 135,
          weight: 135,
          sets: [],
        },
        { exerciseId: 'pull-up', name: 'Pull-Up', plannedSets: 2, plannedReps: null, plannedWeight: null, weight: null, sets: [] },
      ]);
    });

    it("shows a big week's days with a line naming its muscle groups", async () => {
      await storeProgram(seededProgram());
      await storeWeek({
        kind: 'big',
        days: [
          {
            exercises: [
              { exerciseId: 'bench-press', sets: 4 },
              { exerciseId: 'squat', sets: 2 },
            ],
          },
          { exercises: [] },
          { exercises: [{ exerciseId: 'pull-up', sets: 4 }] },
        ],
        pushedGroups: ['chest'],
      });

      await renderPicker();

      expect(screen.getByTestId('pick-day-week')).toHaveTextContent('Big week: Chest');
      expect(screen.getByTestId('pick-day-total-1')).toHaveTextContent('6 sets');
      expect(screen.getByText('Bench Press · 4 sets')).toBeOnTheScreen();
      expect(screen.getByLabelText('Start Day 2')).toBeDisabled();
    });

    it('shows the program days when the saved week is from an earlier week', async () => {
      await storeProgram(seededProgram());
      const lastWeek = startOfWeek(new Date());
      lastWeek.setDate(lastWeek.getDate() - 7);
      await storeWeek({ kind: 'light', days: lightDays, sessions: 1 }, lastWeek);

      await renderPicker();

      expect(screen.queryByTestId('pick-day-week')).not.toBeOnTheScreen();
      expect(screen.getByTestId('pick-day-total-1')).toHaveTextContent('5 sets');
      expect(screen.getByLabelText('Start Day 3')).toBeOnTheScreen();
    });

    it("shows the program days when none of the saved week's exercises is in the program any more", async () => {
      await storeProgram(seededProgram());
      await storeWeek({ kind: 'light', days: [{ exercises: [{ exerciseId: 'retired-lift', sets: 3 }] }], sessions: 1 });

      await renderPicker();

      expect(screen.queryByTestId('pick-day-week')).not.toBeOnTheScreen();
      expect(screen.getByText('Bench Press · 3 sets')).toBeOnTheScreen();
      expect(screen.getByLabelText('Start Day 3')).toBeOnTheScreen();
    });

    it('still asks to split a program with no days, even with a week saved', async () => {
      await storeProgram(seededProgram([]));
      await storeWeek({ kind: 'light', days: lightDays, sessions: 1 });

      await render(<WorkoutScreen />);

      await waitFor(() => {
        expect(screen.getByLabelText('Plan days')).toBeOnTheScreen();
      });
    });
  });

  describe('starting a workout', () => {
    it("opens the first exercise with its plan and saves an unfinished workout holding the day's plan", async () => {
      await storeProgram(seededProgram());
      await renderPicker();

      await startDay(1);

      expect(screen.getByText('Plan: 3 sets · 10 reps · 135 lbs')).toBeOnTheScreen();
      expect(screen.getByTestId('workout-weight-bench-press')).toHaveTextContent('135 lbs');
      expect(screen.getByTestId('workout-sets-bench-press')).toHaveTextContent('No sets logged yet.');
      const saved = await getCurrentWorkout();
      expect(saved?.dayNumber).toBe(1);
      expect(saved?.exercises).toEqual([
        {
          exerciseId: 'bench-press',
          name: 'Bench Press',
          plannedSets: 3,
          plannedReps: 10,
          plannedWeight: 135,
          weight: 135,
          sets: [],
        },
        { exerciseId: 'squat', name: 'Squat', plannedSets: 2, plannedReps: 5, plannedWeight: 225, weight: 225, sets: [] },
      ]);
    });

    it('shows dashes and No weight for an exercise whose plan has no reps or weight', async () => {
      await storeProgram(seededProgram());
      await renderPicker();

      await startDay(3);

      expect(screen.getByText('Plan: 4 sets · — reps · — lbs')).toBeOnTheScreen();
      expect(screen.getByTestId('workout-weight-pull-up')).toHaveTextContent('No weight');
    });
  });

  describe('the workout screen', () => {
    it('shows done and left at a glance, and opens nothing by itself when an exercise is done', async () => {
      await storeProgram(
        seededProgram([
          {
            exercises: [
              { exerciseId: 'bench-press', sets: 2 },
              { exerciseId: 'squat', sets: 3 },
            ],
          },
        ])
      );
      await renderPicker();
      await startDay(1);

      await logReps(10, 'Bench Press');
      await logReps(10, 'Bench Press');

      expect(screen.getByTestId('workout-progress')).toHaveTextContent('Day 1 · 2 of 5 sets · 1 of 2 exercises done');
      expect(screen.getByTestId('workout-status-bench-press')).toHaveTextContent('Done · 2 of 2 sets');
      expect(screen.getByTestId('workout-status-squat')).toHaveTextContent('0 of 3 sets');
      expect(screen.getByLabelText('Log 10 reps of Bench Press')).toBeOnTheScreen();
      expect(screen.queryByLabelText('Log 5 reps of Squat')).not.toBeOnTheScreen();
    });

    it('opens a tapped exercise and closes the one that was open', async () => {
      await storeProgram(seededProgram());
      await renderPicker();
      await startDay(1);

      await fireEvent.press(screen.getByText('Squat'));

      expect(screen.getByLabelText('Log 5 reps of Squat')).toBeOnTheScreen();
      expect(screen.queryByLabelText('Log 10 reps of Bench Press')).not.toBeOnTheScreen();
    });

    it('closes the open exercise when its row is tapped', async () => {
      await storeProgram(seededProgram());
      await renderPicker();
      await startDay(1);

      await fireEvent.press(screen.getByText('Bench Press'));

      expect(screen.queryByLabelText('Log 10 reps of Bench Press')).not.toBeOnTheScreen();
      expect(screen.queryByLabelText('Log 5 reps of Squat')).not.toBeOnTheScreen();
      expect(screen.getByTestId('workout-status-bench-press')).toHaveTextContent('0 of 3 sets');
    });
  });

  describe('logging sets and reps', () => {
    it('logs a set of the tapped reps at the current weight', async () => {
      await storeProgram(seededProgram());
      await renderPicker();
      await startDay(1);

      await logReps(10, 'Bench Press');

      expect(screen.getByTestId('workout-sets-bench-press')).toHaveTextContent('Sets: 10 × 135 lbs');
      expect(screen.getByTestId('workout-status-bench-press')).toHaveTextContent('1 of 3 sets');
    });

    it('offers the planned reps and two either side, with the planned reps marked', async () => {
      await storeProgram(seededProgram());
      await renderPicker();
      await startDay(1);

      for (const reps of [8, 9, 11, 12]) {
        expect(screen.getByLabelText(`Log ${reps} reps of Bench Press`)).not.toBeSelected();
      }
      expect(screen.getByLabelText('Log 10 reps of Bench Press')).toBeSelected();
      expect(screen.queryByLabelText('Log 7 reps of Bench Press')).not.toBeOnTheScreen();
      expect(screen.queryByLabelText('Log 13 reps of Bench Press')).not.toBeOnTheScreen();
    });

    it('offers 1 to 5 reps when the plan is 2', async () => {
      await storeProgram(
        seededProgram([{ exercises: [{ exerciseId: 'bench-press', sets: 3 }] }], [{ ...bench, reps: 2 }])
      );
      await renderPicker();
      await startDay(1);

      expect(screen.getByLabelText('Log 1 rep of Bench Press')).toBeOnTheScreen();
      for (const reps of [2, 3, 4, 5]) {
        expect(screen.getByLabelText(`Log ${reps} reps of Bench Press`)).toBeOnTheScreen();
      }
      expect(screen.getByLabelText('Log 2 reps of Bench Press')).toBeSelected();
      expect(screen.queryByLabelText('Log 6 reps of Bench Press')).not.toBeOnTheScreen();
    });

    it('centres the rep buttons on 10 when the plan has no reps', async () => {
      await storeProgram(seededProgram());
      await renderPicker();
      await startDay(3);

      for (const reps of [8, 9, 10, 11, 12]) {
        expect(screen.getByLabelText(`Log ${reps} reps of Pull-Up`)).toBeOnTheScreen();
      }
      expect(screen.queryByLabelText('Log 7 reps of Pull-Up')).not.toBeOnTheScreen();
    });

    it('logs past the planned sets, at whatever reps were tapped', async () => {
      await storeProgram(seededProgram());
      await renderPicker();
      await startDay(1);

      await logReps(10, 'Bench Press');
      await logReps(9, 'Bench Press');
      await logReps(8, 'Bench Press');
      await logReps(8, 'Bench Press');

      expect(screen.getByTestId('workout-sets-bench-press')).toHaveTextContent(
        'Sets: 10 × 135 lbs, 9 × 135 lbs, 8 × 135 lbs, 8 × 135 lbs'
      );
      expect(screen.getByTestId('workout-status-bench-press')).toHaveTextContent('Done · 4 of 3 sets');
    });

    it('logs typed reps from Other and closes the field', async () => {
      await storeProgram(seededProgram());
      await renderPicker();
      await startDay(1);

      await fireEvent.press(screen.getByLabelText('Type reps for Bench Press'));
      await fireEvent.changeText(screen.getByLabelText('Reps for Bench Press'), '15');
      await fireEvent.press(screen.getByLabelText('Log typed reps of Bench Press'));

      expect(screen.getByTestId('workout-sets-bench-press')).toHaveTextContent('Sets: 15 × 135 lbs');
      expect(screen.queryByLabelText('Reps for Bench Press')).not.toBeOnTheScreen();
    });

    it("logs typed reps from the keyboard's Done key", async () => {
      await storeProgram(seededProgram());
      await renderPicker();
      await startDay(1);

      await fireEvent.press(screen.getByLabelText('Type reps for Bench Press'));
      await fireEvent.changeText(screen.getByLabelText('Reps for Bench Press'), '6');
      await fireEvent(screen.getByLabelText('Reps for Bench Press'), 'submitEditing');

      expect(screen.getByTestId('workout-sets-bench-press')).toHaveTextContent('Sets: 6 × 135 lbs');
    });

    it('logs nothing and keeps the field open for typed reps of 0', async () => {
      await storeProgram(seededProgram());
      await renderPicker();
      await startDay(1);

      await fireEvent.press(screen.getByLabelText('Type reps for Bench Press'));
      await fireEvent.changeText(screen.getByLabelText('Reps for Bench Press'), '0');
      await fireEvent.press(screen.getByLabelText('Log typed reps of Bench Press'));

      expect(screen.getByTestId('workout-sets-bench-press')).toHaveTextContent('No sets logged yet.');
      expect(screen.getByLabelText('Reps for Bench Press')).toBeOnTheScreen();
    });

    it('opens no text field until one is asked for', async () => {
      await storeProgram(seededProgram());
      await renderPicker();
      await startDay(1);

      expect(screen.queryByLabelText('Reps for Bench Press')).not.toBeOnTheScreen();
      expect(screen.queryByLabelText('Weight for Bench Press')).not.toBeOnTheScreen();
    });

    it('Undo last set takes back only the last set', async () => {
      await storeProgram(seededProgram());
      await renderPicker();
      await startDay(1);
      expect(screen.queryByLabelText('Undo last set of Bench Press')).not.toBeOnTheScreen();

      await logReps(10, 'Bench Press');
      await logReps(9, 'Bench Press');
      await fireEvent.press(screen.getByLabelText('Undo last set of Bench Press'));

      expect(screen.getByTestId('workout-sets-bench-press')).toHaveTextContent('Sets: 10 × 135 lbs');
      expect(screen.getByTestId('workout-status-bench-press')).toHaveTextContent('1 of 3 sets');
    });
  });

  describe('logging weight', () => {
    it('steps the weight by 5 lbs and logs the next set at the new weight', async () => {
      await storeProgram(seededProgram());
      await renderPicker();
      await startDay(1);

      await fireEvent.press(screen.getByLabelText('More weight for Bench Press'));
      await fireEvent.press(screen.getByLabelText('More weight for Bench Press'));
      await logReps(8, 'Bench Press');

      expect(screen.getByTestId('workout-weight-bench-press')).toHaveTextContent('145 lbs');
      expect(screen.getByTestId('workout-sets-bench-press')).toHaveTextContent('Sets: 8 × 145 lbs');
    });

    it('keeps earlier sets at the weight they were logged at', async () => {
      await storeProgram(seededProgram());
      await renderPicker();
      await startDay(1);

      await logReps(10, 'Bench Press');
      await fireEvent.press(screen.getByLabelText('Less weight for Bench Press'));
      await logReps(10, 'Bench Press');

      expect(screen.getByTestId('workout-sets-bench-press')).toHaveTextContent('Sets: 10 × 135 lbs, 10 × 130 lbs');
    });

    it('disables − with no weight, and + makes it 5 lbs', async () => {
      await storeProgram(seededProgram());
      await renderPicker();
      await startDay(3);

      expect(screen.getByLabelText('Less weight for Pull-Up')).toBeDisabled();
      await fireEvent.press(screen.getByLabelText('More weight for Pull-Up'));

      expect(screen.getByTestId('workout-weight-pull-up')).toHaveTextContent('5 lbs');
      expect(screen.getByLabelText('Less weight for Pull-Up')).toBeEnabled();
    });

    it('disables − at 0 lbs', async () => {
      await storeProgram(seededProgram([{ exercises: [{ exerciseId: 'bench-press', sets: 3 }] }], [{ ...bench, weight: 5 }]));
      await renderPicker();
      await startDay(1);

      await fireEvent.press(screen.getByLabelText('Less weight for Bench Press'));

      expect(screen.getByTestId('workout-weight-bench-press')).toHaveTextContent('0 lbs');
      expect(screen.getByLabelText('Less weight for Bench Press')).toBeDisabled();
    });

    it('sets a typed weight, reading a comma as a decimal point, and closes the field', async () => {
      await storeProgram(seededProgram());
      await renderPicker();
      await startDay(1);

      await fireEvent.press(screen.getByLabelText('Type weight for Bench Press'));
      expect(screen.getByLabelText('Weight for Bench Press')).toHaveDisplayValue('135');
      await fireEvent.changeText(screen.getByLabelText('Weight for Bench Press'), '137,5');
      await fireEvent.press(screen.getByLabelText('Set weight for Bench Press'));

      expect(screen.getByTestId('workout-weight-bench-press')).toHaveTextContent('137.5 lbs');
      expect(screen.queryByLabelText('Weight for Bench Press')).not.toBeOnTheScreen();
    });

    it('changes nothing and keeps the field open for a typed weight that is not a number', async () => {
      await storeProgram(seededProgram());
      await renderPicker();
      await startDay(1);

      await fireEvent.press(screen.getByLabelText('Type weight for Bench Press'));
      await fireEvent.changeText(screen.getByLabelText('Weight for Bench Press'), '-5');
      await fireEvent.press(screen.getByLabelText('Set weight for Bench Press'));

      expect(screen.getByTestId('workout-weight-bench-press')).toHaveTextContent('135 lbs');
      expect(screen.getByLabelText('Weight for Bench Press')).toBeOnTheScreen();
    });

    it('makes a cleared typed weight No weight, and later sets read as reps only', async () => {
      await storeProgram(seededProgram());
      await renderPicker();
      await startDay(1);

      await fireEvent.press(screen.getByLabelText('Type weight for Bench Press'));
      await fireEvent.changeText(screen.getByLabelText('Weight for Bench Press'), '');
      await fireEvent(screen.getByLabelText('Weight for Bench Press'), 'submitEditing');
      await logReps(10, 'Bench Press');

      expect(screen.getByTestId('workout-weight-bench-press')).toHaveTextContent('No weight');
      expect(screen.getByTestId('workout-sets-bench-press')).toHaveTextContent('Sets: 10 reps');
    });
  });

  describe('resuming an unfinished workout', () => {
    it('saves every tap to the unfinished workout', async () => {
      await storeProgram(seededProgram());
      await renderPicker();
      await startDay(1);

      await logReps(10, 'Bench Press');
      await fireEvent.press(screen.getByLabelText('More weight for Bench Press'));

      const saved = await getCurrentWorkout();
      expect(saved?.exercises[0].sets).toEqual([{ reps: 10, weight: 135 }]);
      expect(saved?.exercises[0].weight).toBe(140);
    });

    it('opens a saved unfinished workout instead of the day picker, on the first exercise not done', async () => {
      await storeProgram(seededProgram());
      await storeWorkout({
        dayNumber: 1,
        startedAt: '2026-02-01T09:00:00.000Z',
        exercises: [
          workoutExercise({
            exerciseId: 'bench-press',
            name: 'Bench Press',
            sets: [
              { reps: 10, weight: 135 },
              { reps: 10, weight: 135 },
              { reps: 9, weight: 135 },
            ],
          }),
          workoutExercise({
            exerciseId: 'squat',
            name: 'Squat',
            plannedSets: 2,
            plannedReps: 5,
            plannedWeight: 225,
            weight: 225,
            sets: [{ reps: 5, weight: 225 }],
          }),
        ],
      } satisfies Workout);

      await renderWorkout();

      expect(screen.queryByText('Pick a day')).not.toBeOnTheScreen();
      expect(screen.getByTestId('workout-progress')).toHaveTextContent('Day 1 · 4 of 5 sets · 1 of 2 exercises done');
      expect(screen.getByLabelText('Log 5 reps of Squat')).toBeOnTheScreen();
      expect(screen.getByTestId('workout-sets-squat')).toHaveTextContent('Sets: 5 × 225 lbs');
    });

    it('keeps the plan it started with when the program has changed since', async () => {
      await storeProgram(
        seededProgram([{ exercises: [{ exerciseId: 'bench-press', sets: 5 }] }], [{ ...bench, weight: 185, reps: 6 }])
      );
      await storeWorkout({
        dayNumber: 1,
        startedAt: '2026-02-01T09:00:00.000Z',
        exercises: [workoutExercise({ exerciseId: 'bench-press', name: 'Bench Press' })],
      } satisfies Workout);

      await renderWorkout();

      expect(screen.getByText('Plan: 3 sets · 10 reps · 135 lbs')).toBeOnTheScreen();
      expect(screen.getByTestId('workout-weight-bench-press')).toHaveTextContent('135 lbs');
    });

    it('shows the day picker when the saved unfinished workout is broken', async () => {
      await storeProgram(seededProgram());
      await AsyncStorage.setItem('currentWorkout', '{"dayNumber": 1, "exercises": "no"}');

      await renderPicker();

      expect(screen.getByLabelText('Start Day 1')).toBeOnTheScreen();
    });
  });

  describe('finishing a workout', () => {
    it('asks before saving, with the logged and planned sets, and saves nothing yet', async () => {
      await storeProgram(seededProgram());
      await renderPicker();
      await startDay(1);
      await logReps(10, 'Bench Press');
      await logReps(10, 'Bench Press');

      await fireEvent.press(screen.getByLabelText('Finish workout'));

      expect(screen.getByText('Save this workout? 2 of 5 planned sets logged.')).toBeOnTheScreen();
      expect(screen.getByLabelText('Save workout')).toBeOnTheScreen();
      expect(screen.queryByLabelText('Finish workout')).not.toBeOnTheScreen();
      expect(await getFinishedWorkouts()).toEqual([]);
      expect(await getCurrentWorkout()).not.toBeNull();
    });

    it('Save workout stores it, clears the unfinished workout, and shows what was saved', async () => {
      await storeProgram(seededProgram());
      await renderPicker();
      await startDay(1);
      await logReps(10, 'Bench Press');
      await logReps(10, 'Bench Press');

      await fireEvent.press(screen.getByLabelText('Finish workout'));
      await fireEvent.press(screen.getByLabelText('Save workout'));

      await waitFor(() => {
        expect(screen.getByText('Workout saved')).toBeOnTheScreen();
      });
      expect(screen.getByText('Day 1 · 2 sets logged')).toBeOnTheScreen();
      expect(screen.getByText('Bench Press: 10 × 135 lbs, 10 × 135 lbs')).toBeOnTheScreen();
      expect(screen.getByText('Squat: skipped')).toBeOnTheScreen();
      const finished = await getFinishedWorkouts();
      expect(finished).toHaveLength(1);
      expect(finished[0].dayNumber).toBe(1);
      expect(finished[0].exercises[0].sets).toEqual([
        { reps: 10, weight: 135 },
        { reps: 10, weight: 135 },
      ]);
      expect(typeof finished[0].finishedAt).toBe('string');
      expect(await getCurrentWorkout()).toBeNull();
    });

    it('ignores a rep tap made while the save is still being stored', async () => {
      await storeProgram(seededProgram());
      await renderPicker();
      await startDay(1);
      await logReps(10, 'Bench Press');
      await fireEvent.press(screen.getByLabelText('Finish workout'));

      // Hold the write of the finished list until after the extra tap.
      let release: () => void = () => {};
      const held = new Promise<void>((resolve) => {
        release = resolve;
      });
      let reachedHold: () => void = () => {};
      const atHold = new Promise<void>((resolve) => {
        reachedHold = resolve;
      });
      // The storage mock's setItem is already a jest.fn, so this wraps its own
      // implementation and puts it back afterwards.
      const setItem = jest.mocked(AsyncStorage.setItem);
      const realSetItem = setItem.getMockImplementation();
      if (!realSetItem) {
        throw new Error('The AsyncStorage mock has no setItem implementation');
      }
      setItem.mockImplementation(async (key, value) => {
        if (key === 'workouts') {
          reachedHold();
          await held;
        }
        return realSetItem(key, value);
      });

      try {
        // A press resolves only once its handler has, so the save is started
        // here and waited for after the hold is let go.
        const saving = fireEvent.press(screen.getByLabelText('Save workout'));
        await atHold;
        // The Save press's act() scope closes on a later task. A second press
        // inside it would overlap the two scopes and leave React's act state
        // broken for every test after this one, so the tap waits for it.
        await new Promise((resolve) => setTimeout(resolve, 50));
        await fireEvent.press(screen.getByLabelText('Log 10 reps of Bench Press'));
        release();
        await saving;

        await waitFor(() => {
          expect(screen.getByText('Workout saved')).toBeOnTheScreen();
        });
      } finally {
        // Lets the held write through and restores setItem even when the test
        // fails, so storage isn't left stuck for the tests after this one.
        release();
        setItem.mockImplementation(realSetItem);
      }
      expect(await getCurrentWorkout()).toBeNull();
      const finished = await getFinishedWorkouts();
      expect(finished).toHaveLength(1);
      expect(finished[0].exercises[0].sets).toEqual([{ reps: 10, weight: 135 }]);
    });

    it('Keep going closes the question and saves nothing', async () => {
      await storeProgram(seededProgram());
      await renderPicker();
      await startDay(1);
      await logReps(10, 'Bench Press');

      await fireEvent.press(screen.getByLabelText('Finish workout'));
      await fireEvent.press(screen.getByLabelText('Keep going'));

      expect(screen.getByLabelText('Finish workout')).toBeOnTheScreen();
      expect(screen.queryByLabelText('Save workout')).not.toBeOnTheScreen();
      expect(await getFinishedWorkouts()).toEqual([]);
    });

    it('with nothing logged, offers to discard instead of save', async () => {
      await storeProgram(seededProgram());
      await renderPicker();
      await startDay(1);

      await fireEvent.press(screen.getByLabelText('Finish workout'));

      expect(screen.getByText("No sets logged yet, so there's nothing to save.")).toBeOnTheScreen();
      expect(screen.queryByLabelText('Save workout')).not.toBeOnTheScreen();
      await fireEvent.press(screen.getByLabelText('Discard workout'));

      await waitFor(() => {
        expect(screen.getByText('Pick a day')).toBeOnTheScreen();
      });
      expect(await getCurrentWorkout()).toBeNull();
      expect(await getFinishedWorkouts()).toEqual([]);
    });

    it('Done after saving goes back to the screen underneath', async () => {
      await storeProgram(seededProgram());
      await renderPicker();
      await startDay(1);
      await logReps(10, 'Bench Press');
      await fireEvent.press(screen.getByLabelText('Finish workout'));
      await fireEvent.press(screen.getByLabelText('Save workout'));
      await waitFor(() => {
        expect(screen.getByText('Workout saved')).toBeOnTheScreen();
      });

      await fireEvent.press(screen.getByLabelText('Done'));

      expect(mockBack).toHaveBeenCalled();
      expect(mockReplace).not.toHaveBeenCalled();
    });

    it('Done after saving goes home when there is nothing underneath', async () => {
      mockCanGoBack.mockReturnValue(false);
      await storeProgram(seededProgram());
      await renderPicker();
      await startDay(1);
      await logReps(10, 'Bench Press');
      await fireEvent.press(screen.getByLabelText('Finish workout'));
      await fireEvent.press(screen.getByLabelText('Save workout'));
      await waitFor(() => {
        expect(screen.getByText('Workout saved')).toBeOnTheScreen();
      });

      await fireEvent.press(screen.getByLabelText('Done'));

      expect(mockReplace).toHaveBeenCalledWith('/');
      expect(mockBack).not.toHaveBeenCalled();
    });
  });

  describe('discarding a workout', () => {
    it('asks first, then returns to the day picker without saving anything', async () => {
      await storeProgram(seededProgram());
      await renderPicker();
      await startDay(1);
      await logReps(10, 'Bench Press');

      await fireEvent.press(screen.getByLabelText('Discard workout'));
      expect(screen.getByText("Discard this workout? Its logged sets won't be saved.")).toBeOnTheScreen();
      expect(await getCurrentWorkout()).not.toBeNull();
      await fireEvent.press(screen.getByLabelText('Discard'));

      await waitFor(() => {
        expect(screen.getByText('Pick a day')).toBeOnTheScreen();
      });
      expect(await getCurrentWorkout()).toBeNull();
      expect(await getFinishedWorkouts()).toEqual([]);
    });
  });
});
