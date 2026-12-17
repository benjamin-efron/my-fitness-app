import AsyncStorage from '@react-native-async-storage/async-storage';
import { createRef } from 'react';
import { ScrollView } from 'react-native';
import type { ScrollViewInstance } from 'react-native';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';

import WorkoutScreen from './index';
import { colors } from '@/constants/theme';
import { weekStartOf } from '@/data/flexibleWeek';
import type { Program, ProgramDay, ProgramExerciseTarget } from '@/data/programStorage';
import type { Workout, WorkoutExercise, WorkoutSet } from '@/data/workout';
import { getCurrentWorkout, getFinishedWorkouts } from '@/data/workoutStorage';

jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock')
);

const mockPush = jest.fn();
const mockBack = jest.fn();
const mockReplace = jest.fn();
const mockCanGoBack = jest.fn(() => true);

// Captures the latest callback the screen registers via `useFocusEffect`,
// so a test can simulate coming back to the screen (from Program, say)
// without remounting it, as in `calibrate/index.test.tsx`.
let mockRunFocusEffect: () => void = () => {};

jest.mock('expo-router', () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports -- inline require keeps this factory self-contained per Jest's module-mocking convention
  const ReactActual = require('react');
  // eslint-disable-next-line @typescript-eslint/no-require-imports -- as above
  const { Text } = require('react-native');
  return {
    // Shows each screen's title as text, as the real header does.
    Stack: { Screen: ({ options }: { options: { title: string } }) => ReactActual.createElement(Text, null, options.title) },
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
  return { plannedSets: 3, plannedReps: 10, plannedWeight: 135, sets: toDo(3, 10, 135), ...overrides };
}

/** `count` sets still to do at the same reps and weight. */
function toDo(count: number, reps: number | null, weight: number | null): WorkoutSet[] {
  return Array.from({ length: count }, () => ({ reps, weight, done: false }));
}

function logged(reps: number, weight: number | null): WorkoutSet {
  return { reps, weight, done: true };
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
  await press(screen.getByLabelText(`Start Day ${number}`));
  await waitFor(() => {
    expect(screen.getByTestId('workout-progress')).toBeOnTheScreen();
  });
}

// How far the clock is moved on, so tests don't wait out the double-tap guard.
let skipped = 0;
const realNow = Date.now.bind(Date);

/** Taps, then moves the clock on so the next tap isn't taken for a double tap. Use `fireEvent.press` to tap quickly. */
async function press(element: Parameters<typeof fireEvent.press>[0]) {
  await fireEvent.press(element);
  skipped += 1000;
}

/** Taps `reps` on the set with the controls. Logs nothing. */
async function pickReps(reps: number, name: string, set: number) {
  await press(screen.getByLabelText(`${reps} ${reps === 1 ? 'rep' : 'reps'} for ${name} set ${set}`));
}

async function complete(set: number, name: string) {
  await press(screen.getByLabelText(`Complete set ${set} of ${name}`));
}

/** Taps another set's row, which moves the controls to it. */
async function goTo(set: number, name: string) {
  await press(screen.getByLabelText(new RegExp(`^(Change|Go to) set ${set} of ${name},`)));
}

async function openWeight(set: number, name: string) {
  await press(screen.getByLabelText(new RegExp(`^Type weight for ${name} set ${set},`)));
}

/** The row of a logged set, which says what it was logged at. */
function loggedRow(set: number, name: string, value: string) {
  return screen.getByLabelText(`Change set ${set} of ${name}, ${value}`);
}

/** The row of a set still to do that doesn't have the controls. */
function toDoRow(set: number, name: string, value: string) {
  return screen.getByLabelText(`Go to set ${set} of ${name}, ${value}`);
}

/** The weight shown on the set with the controls. */
function weightOf(exerciseId: string, set: number) {
  return screen.getByTestId(`workout-weight-${exerciseId}-${set}`);
}

async function savedSets(exercise = 0) {
  return (await getCurrentWorkout())?.exercises[exercise].sets;
}

describe('WorkoutScreen (/workout)', () => {
  beforeEach(() => {
    mockCanGoBack.mockReturnValue(true);
    skipped = 0;
    jest.spyOn(Date, 'now').mockImplementation(() => realNow() + skipped);
  });

  afterEach(async () => {
    // Waits for any save still queued by the test before wiping storage, so
    // it can't land in the next test.
    await getCurrentWorkout();
    await AsyncStorage.clear();
    jest.clearAllMocks();
  });

  describe('choosing a day', () => {
    it('offers Program when no program is stored', async () => {
      await render(<WorkoutScreen />);

      await waitFor(() => {
        expect(screen.getByText('No program yet — build one to start a workout.')).toBeOnTheScreen();
      });
      await press(screen.getByLabelText('Program'));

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

    it('asks to split an unsplit program into days, and Plan days opens Program on its days', async () => {
      await storeProgram(seededProgram([]));

      await render(<WorkoutScreen />);

      await waitFor(() => {
        expect(
          screen.getByText("Your program isn't split into days yet. Split it into days to start a workout.")
        ).toBeOnTheScreen();
      });
      expect(screen.queryByText('Pick a day')).not.toBeOnTheScreen();
      await press(screen.getByLabelText('Plan days'));

      expect(mockPush).toHaveBeenCalledWith('/program?tab=days');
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
    /** A saved week, for the week `when` is in: this week unless told otherwise. */
    async function storeWeek(week: Record<string, unknown>, when: Date = new Date()) {
      await AsyncStorage.setItem(
        'week',
        JSON.stringify({ weekStart: weekStartOf(when), updatedAt: new Date().toISOString(), ...week })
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
          sets: toDo(4, 10, 135),
        },
        {
          exerciseId: 'pull-up',
          name: 'Pull-Up',
          plannedSets: 2,
          plannedReps: null,
          plannedWeight: null,
          sets: toDo(2, null, null),
        },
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
      const lastWeek = new Date();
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
    it("opens the first exercise at its first set, with the rest as rows, and saves a copy of the day's plan", async () => {
      await storeProgram(seededProgram());
      await renderPicker();

      await startDay(1);

      expect(screen.getByText('Day 1')).toBeOnTheScreen();
      expect(screen.getByText('Plan: 3 sets · 10 reps · 135 lbs')).toBeOnTheScreen();
      expect(weightOf('bench-press', 1)).toHaveTextContent('135 lbs');
      expect(screen.getByLabelText('10 reps for Bench Press set 1')).toBeSelected();
      expect(toDoRow(2, 'Bench Press', '10 × 135 lbs')).toBeOnTheScreen();
      expect(toDoRow(3, 'Bench Press', '10 × 135 lbs')).toBeOnTheScreen();
      expect(screen.queryByText('Set 4')).not.toBeOnTheScreen();
      const saved = await getCurrentWorkout();
      expect(saved?.dayNumber).toBe(1);
      expect(saved?.exercises).toEqual([
        {
          exerciseId: 'bench-press',
          name: 'Bench Press',
          plannedSets: 3,
          plannedReps: 10,
          plannedWeight: 135,
          sets: toDo(3, 10, 135),
        },
        {
          exerciseId: 'squat',
          name: 'Squat',
          plannedSets: 2,
          plannedReps: 5,
          plannedWeight: 225,
          sets: toDo(2, 5, 225),
        },
      ]);
    });

    it("has no weight and needs reps before completing when the plan has neither", async () => {
      await storeProgram(seededProgram());
      await renderPicker();

      await startDay(3);

      expect(screen.getByText('Plan: 4 sets · — reps · — lbs')).toBeOnTheScreen();
      expect(weightOf('pull-up', 1)).toHaveTextContent('No weight');
      expect(screen.getByLabelText('Complete set 1 of Pull-Up')).toBeDisabled();
      expect(toDoRow(2, 'Pull-Up', '— reps')).toBeOnTheScreen();
      for (const reps of [8, 9, 10, 11, 12]) {
        expect(screen.getByLabelText(`${reps} reps for Pull-Up set 1`)).not.toBeSelected();
      }
    });
  });

  describe('the list of exercises', () => {
    it('opens a tapped exercise and closes the one that was open', async () => {
      await storeProgram(seededProgram());
      await renderPicker();
      await startDay(1);

      await press(screen.getByText('Squat'));

      expect(screen.getByLabelText('Complete set 1 of Squat')).toBeOnTheScreen();
      expect(screen.queryByLabelText('Complete set 1 of Bench Press')).not.toBeOnTheScreen();
    });

    it('closes the open exercise when its name is tapped', async () => {
      await storeProgram(seededProgram());
      await renderPicker();
      await startDay(1);

      await press(screen.getByText('Bench Press'));

      expect(screen.queryByLabelText(/^Complete set/)).not.toBeOnTheScreen();
      expect(screen.getByTestId('workout-status-bench-press')).toHaveTextContent('0 of 3 sets');
    });

    it('a closed exercise shows what was logged', async () => {
      await storeProgram(seededProgram());
      await renderPicker();
      await startDay(1);
      await complete(1, 'Bench Press');
      await pickReps(8, 'Bench Press', 2);
      await complete(2, 'Bench Press');

      await press(screen.getByText('Bench Press'));

      expect(screen.getByText('10 × 135 lbs, 8 × 135 lbs')).toBeOnTheScreen();
    });
  });

  describe('moving on to the next exercise', () => {
    const threeExercises = [
      {
        exercises: [
          { exerciseId: 'bench-press', sets: 1 },
          { exerciseId: 'squat', sets: 1 },
          { exerciseId: 'pull-up', sets: 1 },
        ],
      },
    ];

    it('opens the next exercise after the last set, and shows what is done', async () => {
      await storeProgram(seededProgram());
      await renderPicker();
      await startDay(1);

      await complete(1, 'Bench Press');
      await complete(2, 'Bench Press');
      expect(screen.queryByLabelText('Complete set 1 of Squat')).not.toBeOnTheScreen();
      await complete(3, 'Bench Press');

      expect(screen.getByLabelText('Complete set 1 of Squat')).toBeOnTheScreen();
      expect(screen.queryByLabelText('Add a set of Bench Press')).not.toBeOnTheScreen();
      expect(screen.getByTestId('workout-progress')).toHaveTextContent('3 of 5 sets · 1 of 2 exercises done');
      expect(screen.getByTestId('workout-status-bench-press')).toHaveTextContent('Done · 3 of 3 sets');
    });

    it('scrolls to the exercise it opens, once it has been laid out there', async () => {
      // Every ScrollView in tests shares one mocked scrollTo.
      const ref = createRef<ScrollViewInstance>();
      const { unmount } = await render(<ScrollView ref={ref} />);
      const scrollTo = jest.mocked(ref.current?.scrollTo);
      await unmount();
      await storeProgram(seededProgram(threeExercises));
      await renderPicker();
      await startDay(1);
      const layOut = (id: string, y: number) =>
        fireEvent(screen.getByTestId(`workout-exercise-${id}`), 'layout', { nativeEvent: { layout: { x: 0, y, width: 358, height: 400 } } });

      await layOut('squat', 400);
      expect(scrollTo).not.toHaveBeenCalled();
      await complete(1, 'Bench Press');
      await layOut('squat', 100);

      expect(scrollTo).toHaveBeenCalledTimes(1);
      expect(scrollTo).toHaveBeenCalledWith({ y: 84, animated: true });
    });

    it('comes back round to an exercise that was skipped', async () => {
      await storeProgram(seededProgram(threeExercises));
      await renderPicker();
      await startDay(1);

      await complete(1, 'Bench Press');
      await press(screen.getByText('Pull-Up'));
      await pickReps(8, 'Pull-Up', 1);
      await complete(1, 'Pull-Up');

      expect(screen.getByLabelText('Complete set 1 of Squat')).toBeOnTheScreen();
    });

    it('waits for a set that was added', async () => {
      await storeProgram(seededProgram(threeExercises));
      await renderPicker();
      await startDay(1);

      await press(screen.getByLabelText('Add a set of Bench Press'));
      await complete(1, 'Bench Press');
      expect(screen.getByLabelText('Complete set 2 of Bench Press')).toBeOnTheScreen();
      await complete(2, 'Bench Press');

      expect(screen.getByLabelText('Complete set 1 of Squat')).toBeOnTheScreen();
    });

    it('closes the last exercise and points to finishing once all are done', async () => {
      await storeProgram(seededProgram([{ exercises: [{ exerciseId: 'squat', sets: 1 }] }]));
      await renderPicker();
      await startDay(1);
      expect(screen.queryByText("That's every exercise done.")).not.toBeOnTheScreen();

      await complete(1, 'Squat');

      expect(screen.queryByLabelText('Add a set of Squat')).not.toBeOnTheScreen();
      expect(screen.getByText("That's every exercise done.")).toBeOnTheScreen();
    });

    it('scrolls to Finish, which stands out, once all are done', async () => {
      const ref = createRef<ScrollViewInstance>();
      const { unmount } = await render(<ScrollView ref={ref} />);
      const scrollTo = jest.mocked(ref.current?.scrollTo);
      await unmount();
      await storeProgram(seededProgram([{ exercises: [{ exerciseId: 'squat', sets: 1 }] }]));
      await renderPicker();
      await startDay(1);
      expect(screen.getByLabelText('Finish workout')).not.toHaveStyle({ backgroundColor: colors.text });

      await complete(1, 'Squat');
      await fireEvent(screen.getByTestId('workout-end'), 'layout', { nativeEvent: { layout: { x: 0, y: 200, width: 358, height: 100 } } });

      expect(screen.getByLabelText('Finish workout')).toHaveStyle({ backgroundColor: colors.text });
      expect(scrollTo).toHaveBeenCalledWith({ y: 184, animated: true });
    });
  });

  // Each of these taps puts a different button under the finger.
  describe('double taps', () => {
    /** Starts Day 1 with the first `count` Bench Press sets logged. */
    async function startWithLogged(count: number) {
      await storeProgram(seededProgram());
      await renderPicker();
      await startDay(1);
      for (let set = 1; set <= count; set += 1) {
        await complete(set, 'Bench Press');
      }
    }

    it.each([
      ['Complete', 0, 'Complete set 1 of Bench Press', 'Complete set 2 of Bench Press'],
      ["Complete on an exercise's last set", 2, 'Complete set 3 of Bench Press', 'Complete set 1 of Squat'],
      ["a later set's row", 0, /^Go to set 3 of Bench Press/, 'Complete set 3 of Bench Press'],
      ['Add set', 0, 'Add a set of Bench Press', 'More weight for Bench Press set 1'],
      ["an exercise's name", 0, /^Squat, /, 'Complete set 1 of Squat'],
    ])('a second tap right after %s does nothing', async (_what, done, first, landsOn) => {
      await startWithLogged(done);
      await fireEvent.press(screen.getByLabelText(first));
      const before = await getCurrentWorkout();

      await fireEvent.press(screen.getByLabelText(landsOn));

      expect(await getCurrentWorkout()).toEqual(before);
      skipped += 1000;
      await press(screen.getByLabelText(landsOn));
      expect(await getCurrentWorkout()).not.toEqual(before);
    });

    it.each([
      ['Mark not done', 'Mark set 1 of Bench Press not done', 'Complete set 1 of Bench Press'],
      ['Done', 'Done changing set 1 of Bench Press', '11 reps for Bench Press set 2'],
    ])('a second tap right after %s does nothing', async (_what, first, landsOn) => {
      await startWithLogged(1);
      await goTo(1, 'Bench Press');
      await fireEvent.press(screen.getByLabelText(first));
      const before = await getCurrentWorkout();

      await fireEvent.press(screen.getByLabelText(landsOn));

      expect(await getCurrentWorkout()).toEqual(before);
    });

    it('a second tap right after Discard workout or Finish workout confirms nothing', async () => {
      await startWithLogged(1);

      await fireEvent.press(screen.getByLabelText('Discard workout'));
      await fireEvent.press(screen.getByLabelText('Discard'));
      expect(await getCurrentWorkout()).not.toBeNull();
      skipped += 1000;
      await press(screen.getByLabelText('Keep going'));

      await fireEvent.press(screen.getByLabelText('Finish workout'));
      await fireEvent.press(screen.getByLabelText('Save workout'));
      expect(await getFinishedWorkouts()).toEqual([]);
    });

    it('quick taps on weight all count', async () => {
      await startWithLogged(0);

      await fireEvent.press(screen.getByLabelText('More weight for Bench Press set 1'));
      await fireEvent.press(screen.getByLabelText('More weight for Bench Press set 1'));
      await fireEvent.press(screen.getByLabelText('Complete set 1 of Bench Press'));

      expect(await savedSets()).toEqual([logged(10, 145), ...toDo(2, 10, 145)]);
    });
  });

  describe('logging sets and reps', () => {
    it('picking reps marks them on that set only and logs nothing', async () => {
      await storeProgram(seededProgram());
      await renderPicker();
      await startDay(1);

      await pickReps(9, 'Bench Press', 1);

      expect(screen.getByLabelText('9 reps for Bench Press set 1')).toBeSelected();
      expect(screen.getByLabelText('10 reps for Bench Press set 1')).not.toBeSelected();
      expect(toDoRow(2, 'Bench Press', '10 × 135 lbs')).toBeOnTheScreen();
      expect(screen.getByTestId('workout-status-bench-press')).toHaveTextContent('0 of 3 sets');
      expect(await savedSets()).toEqual([{ reps: 9, weight: 135, done: false }, ...toDo(2, 10, 135)]);
    });

    it("Complete logs the set's reps and weight, and moves the controls to the next set", async () => {
      await storeProgram(seededProgram());
      await renderPicker();
      await startDay(1);

      await pickReps(9, 'Bench Press', 1);
      await complete(1, 'Bench Press');

      expect(loggedRow(1, 'Bench Press', '9 × 135 lbs')).toBeOnTheScreen();
      expect(screen.getByTestId('workout-status-bench-press')).toHaveTextContent('1 of 3 sets');
      expect(screen.getByLabelText('Complete set 2 of Bench Press')).toBeOnTheScreen();
      expect(toDoRow(3, 'Bench Press', '10 × 135 lbs')).toBeOnTheScreen();
    });

    it('offers the planned reps and two either side, with the planned reps marked', async () => {
      await storeProgram(seededProgram());
      await renderPicker();
      await startDay(1);

      for (const reps of [8, 9, 11, 12]) {
        expect(screen.getByLabelText(`${reps} reps for Bench Press set 1`)).not.toBeSelected();
      }
      expect(screen.getByLabelText('10 reps for Bench Press set 1')).toBeSelected();
      expect(screen.queryByLabelText('7 reps for Bench Press set 1')).not.toBeOnTheScreen();
      expect(screen.queryByLabelText('13 reps for Bench Press set 1')).not.toBeOnTheScreen();
    });

    it('offers 1 to 5 reps when the plan is 2', async () => {
      await storeProgram(
        seededProgram([{ exercises: [{ exerciseId: 'bench-press', sets: 1 }] }], [{ ...bench, reps: 2 }])
      );
      await renderPicker();
      await startDay(1);

      expect(screen.getByLabelText('1 rep for Bench Press set 1')).toBeOnTheScreen();
      for (const reps of [2, 3, 4, 5]) {
        expect(screen.getByLabelText(`${reps} reps for Bench Press set 1`)).toBeOnTheScreen();
      }
      expect(screen.getByLabelText('2 reps for Bench Press set 1')).toBeSelected();
      expect(screen.queryByLabelText('6 reps for Bench Press set 1')).not.toBeOnTheScreen();
    });

    it('centres the rep buttons on 10 when the plan has no reps, and Complete works once reps are picked', async () => {
      await storeProgram(seededProgram());
      await renderPicker();
      await startDay(3);

      for (const reps of [8, 9, 10, 11, 12]) {
        expect(screen.getByLabelText(`${reps} reps for Pull-Up set 1`)).toBeOnTheScreen();
      }
      await pickReps(8, 'Pull-Up', 1);
      expect(screen.getByLabelText('Complete set 1 of Pull-Up')).toBeEnabled();
      await complete(1, 'Pull-Up');

      expect(loggedRow(1, 'Pull-Up', '8 reps')).toBeOnTheScreen();
    });

    it("typed reps from Other become the set's reps, shown after the five and marked, without logging", async () => {
      await storeProgram(seededProgram());
      await renderPicker();
      await startDay(1);

      await press(screen.getByLabelText('Type reps for Bench Press set 1'));
      await fireEvent.changeText(screen.getByLabelText('Reps for Bench Press set 1'), '15');
      await press(screen.getByLabelText('Set reps for Bench Press set 1'));

      expect(screen.getByLabelText('15 reps for Bench Press set 1')).toBeSelected();
      expect(screen.getByLabelText('10 reps for Bench Press set 1')).not.toBeSelected();
      expect(screen.queryByLabelText('Reps for Bench Press set 1')).not.toBeOnTheScreen();
      expect(screen.getByTestId('workout-status-bench-press')).toHaveTextContent('0 of 3 sets');
      await complete(1, 'Bench Press');
      expect(loggedRow(1, 'Bench Press', '15 × 135 lbs')).toBeOnTheScreen();
    });

    it("sets typed reps from the keyboard's Done key", async () => {
      await storeProgram(seededProgram());
      await renderPicker();
      await startDay(1);

      await press(screen.getByLabelText('Type reps for Bench Press set 1'));
      await fireEvent.changeText(screen.getByLabelText('Reps for Bench Press set 1'), '6');
      await fireEvent(screen.getByLabelText('Reps for Bench Press set 1'), 'submitEditing');

      expect(screen.getByLabelText('6 reps for Bench Press set 1')).toBeSelected();
      expect(screen.queryByLabelText('Reps for Bench Press set 1')).not.toBeOnTheScreen();
    });

    it.each(['0', ''])('changes nothing, keeps the field open and says why when typed reps of "%s" are set', async (typed) => {
      await storeProgram(seededProgram());
      await renderPicker();
      await startDay(1);

      await press(screen.getByLabelText('Type reps for Bench Press set 1'));
      await fireEvent.changeText(screen.getByLabelText('Reps for Bench Press set 1'), typed);
      await press(screen.getByLabelText('Set reps for Bench Press set 1'));

      expect(screen.getByLabelText('Reps for Bench Press set 1')).toBeOnTheScreen();
      expect(screen.getByText('Type a whole number of reps, 1 or more.')).toBeOnTheScreen();
      expect(screen.getByLabelText('10 reps for Bench Press set 1')).toBeSelected();
    });

    it('opens no text field until one is asked for', async () => {
      await storeProgram(seededProgram());
      await renderPicker();
      await startDay(1);

      expect(screen.queryByLabelText('Reps for Bench Press set 1')).not.toBeOnTheScreen();
      expect(screen.queryByLabelText('Weight for Bench Press set 1')).not.toBeOnTheScreen();
    });

    it('sets done out of order keep their numbers', async () => {
      await storeProgram(seededProgram());
      await renderPicker();
      await startDay(1);

      await goTo(3, 'Bench Press');
      await pickReps(8, 'Bench Press', 3);
      await complete(3, 'Bench Press');
      await complete(1, 'Bench Press');

      expect(loggedRow(1, 'Bench Press', '10 × 135 lbs')).toBeOnTheScreen();
      expect(screen.getByLabelText('Complete set 2 of Bench Press')).toBeOnTheScreen();
      expect(loggedRow(3, 'Bench Press', '8 × 135 lbs')).toBeOnTheScreen();
    });

    it('Add set copies the last set, and logs past the planned sets', async () => {
      await storeProgram(seededProgram());
      await renderPicker();
      await startDay(1);
      await complete(1, 'Bench Press');
      await complete(2, 'Bench Press');
      await pickReps(8, 'Bench Press', 3);
      await complete(3, 'Bench Press');

      await press(screen.getByText('Bench Press'));
      await press(screen.getByLabelText('Add a set of Bench Press'));

      expect(screen.getByLabelText('8 reps for Bench Press set 4')).toBeSelected();
      expect(weightOf('bench-press', 4)).toHaveTextContent('135 lbs');
      await complete(4, 'Bench Press');
      expect(screen.getByTestId('workout-status-bench-press')).toHaveTextContent('Done · 4 of 3 sets');
    });
  });

  describe('correcting a logged set', () => {
    async function startWithTwoLogged() {
      await storeProgram(seededProgram());
      await renderPicker();
      await startDay(1);
      await complete(1, 'Bench Press');
      await complete(2, 'Bench Press');
    }

    it('changes the reps and weight of that set only, and keeps it logged', async () => {
      await startWithTwoLogged();

      await goTo(1, 'Bench Press');
      await pickReps(9, 'Bench Press', 1);
      await press(screen.getByLabelText('More weight for Bench Press set 1'));
      expect(await savedSets()).toEqual([logged(9, 140), logged(10, 135), ...toDo(1, 10, 135)]);
      await press(screen.getByLabelText('Done changing set 1 of Bench Press'));

      expect(loggedRow(1, 'Bench Press', '9 × 140 lbs')).toBeOnTheScreen();
      expect(loggedRow(2, 'Bench Press', '10 × 135 lbs')).toBeOnTheScreen();
      expect(screen.getByLabelText('Complete set 3 of Bench Press')).toBeOnTheScreen();
    });

    it('Done uses a typed weight', async () => {
      await startWithTwoLogged();

      await goTo(1, 'Bench Press');
      await openWeight(1, 'Bench Press');
      await fireEvent.changeText(screen.getByLabelText('Weight for Bench Press set 1'), '125');
      await press(screen.getByLabelText('Done changing set 1 of Bench Press'));

      expect(loggedRow(1, 'Bench Press', '10 × 125 lbs')).toBeOnTheScreen();
      expect(await savedSets()).toEqual([logged(10, 125), logged(10, 135), ...toDo(1, 10, 135)]);
    });

    it('marking it not done keeps its place, reps and weight, and leaves the others logged', async () => {
      await startWithTwoLogged();

      await goTo(1, 'Bench Press');
      await press(screen.getByLabelText('Mark set 1 of Bench Press not done'));

      expect(screen.getByLabelText('Complete set 1 of Bench Press')).toBeOnTheScreen();
      expect(screen.getByLabelText('10 reps for Bench Press set 1')).toBeSelected();
      expect(loggedRow(2, 'Bench Press', '10 × 135 lbs')).toBeOnTheScreen();
      expect(screen.getByTestId('workout-status-bench-press')).toHaveTextContent('1 of 3 sets');
      expect(await savedSets()).toEqual([...toDo(1, 10, 135), logged(10, 135), ...toDo(1, 10, 135)]);
    });

    it('marking a later set not done keeps the controls on it', async () => {
      await startWithTwoLogged();
      await goTo(1, 'Bench Press');
      await press(screen.getByLabelText('Mark set 1 of Bench Press not done'));

      await goTo(2, 'Bench Press');
      await press(screen.getByLabelText('Mark set 2 of Bench Press not done'));

      expect(screen.getByLabelText('Complete set 2 of Bench Press')).toBeOnTheScreen();
    });

    it('stays on the exercise when a finished one is corrected', async () => {
      await startWithTwoLogged();
      await complete(3, 'Bench Press');

      await press(screen.getByText('Bench Press'));
      expect(screen.queryByLabelText(/^Complete set/)).not.toBeOnTheScreen();
      await goTo(3, 'Bench Press');
      await pickReps(8, 'Bench Press', 3);
      await press(screen.getByLabelText('Done changing set 3 of Bench Press'));

      expect(loggedRow(3, 'Bench Press', '8 × 135 lbs')).toBeOnTheScreen();
    });
  });

  describe('logging weight', () => {
    it("steps a set's weight by 5 lbs, carries it to the later sets, and completes at the new weight", async () => {
      await storeProgram(seededProgram());
      await renderPicker();
      await startDay(1);

      await press(screen.getByLabelText('More weight for Bench Press set 1'));
      await press(screen.getByLabelText('More weight for Bench Press set 1'));
      await complete(1, 'Bench Press');

      expect(loggedRow(1, 'Bench Press', '10 × 145 lbs')).toBeOnTheScreen();
      expect(weightOf('bench-press', 2)).toHaveTextContent('145 lbs');
      expect(toDoRow(3, 'Bench Press', '10 × 145 lbs')).toBeOnTheScreen();
    });

    it('changes the later sets but not the earlier ones', async () => {
      await storeProgram(seededProgram());
      await renderPicker();
      await startDay(1);

      await goTo(2, 'Bench Press');
      await press(screen.getByLabelText('Less weight for Bench Press set 2'));

      expect(toDoRow(1, 'Bench Press', '10 × 135 lbs')).toBeOnTheScreen();
      expect(weightOf('bench-press', 2)).toHaveTextContent('130 lbs');
      expect(toDoRow(3, 'Bench Press', '10 × 130 lbs')).toBeOnTheScreen();
    });

    it('keeps logged sets at the weight they were completed at', async () => {
      await storeProgram(seededProgram());
      await renderPicker();
      await startDay(1);
      await complete(1, 'Bench Press');

      await press(screen.getByLabelText('Less weight for Bench Press set 2'));

      expect(loggedRow(1, 'Bench Press', '10 × 135 lbs')).toBeOnTheScreen();
      expect(weightOf('bench-press', 2)).toHaveTextContent('130 lbs');
    });

    it('disables − with no weight, and + makes it 5 lbs', async () => {
      await storeProgram(seededProgram());
      await renderPicker();
      await startDay(3);

      expect(screen.getByLabelText('Less weight for Pull-Up set 1')).toBeDisabled();
      await press(screen.getByLabelText('More weight for Pull-Up set 1'));

      expect(weightOf('pull-up', 1)).toHaveTextContent('5 lbs');
    });

    it('disables − at 0 lbs', async () => {
      await storeProgram(seededProgram([{ exercises: [{ exerciseId: 'bench-press', sets: 1 }] }], [{ ...bench, weight: 0 }]));
      await renderPicker();
      await startDay(1);

      expect(weightOf('bench-press', 1)).toHaveTextContent('0 lbs');
      expect(screen.getByLabelText('Less weight for Bench Press set 1')).toBeDisabled();
    });

    it('sets a typed weight, reading a comma as a decimal point, and closes the field', async () => {
      await storeProgram(seededProgram());
      await renderPicker();
      await startDay(1);

      await openWeight(1, 'Bench Press');
      expect(screen.getByLabelText('Weight for Bench Press set 1')).toHaveDisplayValue('135');
      await fireEvent.changeText(screen.getByLabelText('Weight for Bench Press set 1'), '137,5');
      await press(screen.getByLabelText('Set weight for Bench Press set 1'));

      expect(weightOf('bench-press', 1)).toHaveTextContent('137.5 lbs');
      expect(screen.queryByLabelText('Weight for Bench Press set 1')).not.toBeOnTheScreen();
    });

    it('changes nothing and keeps the field open for a typed weight that is not a number', async () => {
      await storeProgram(seededProgram());
      await renderPicker();
      await startDay(1);

      await openWeight(1, 'Bench Press');
      await fireEvent.changeText(screen.getByLabelText('Weight for Bench Press set 1'), 'heavy');
      await press(screen.getByLabelText('Set weight for Bench Press set 1'));

      expect(screen.getByLabelText('Weight for Bench Press set 1')).toHaveDisplayValue('heavy');
      expect(await savedSets()).toEqual(toDo(3, 10, 135));
    });

    it('makes a cleared typed weight No weight, and the completed set reads as reps only', async () => {
      await storeProgram(seededProgram());
      await renderPicker();
      await startDay(1);

      await openWeight(1, 'Bench Press');
      await fireEvent.changeText(screen.getByLabelText('Weight for Bench Press set 1'), '');
      await press(screen.getByLabelText('Set weight for Bench Press set 1'));
      expect(weightOf('bench-press', 1)).toHaveTextContent('No weight');
      await complete(1, 'Bench Press');

      expect(loggedRow(1, 'Bench Press', '10 reps')).toBeOnTheScreen();
    });
  });

  describe('a typed value that was not Set', () => {
    async function typeInto(label: string, text: string) {
      await fireEvent.changeText(screen.getByLabelText(label), text);
    }

    it('Complete logs a typed weight and carries it to the later sets', async () => {
      await storeProgram(seededProgram());
      await renderPicker();
      await startDay(1);

      await openWeight(1, 'Bench Press');
      await typeInto('Weight for Bench Press set 1', '145');
      await complete(1, 'Bench Press');

      expect(screen.queryByLabelText(/^Weight for/)).not.toBeOnTheScreen();
      expect(await savedSets()).toEqual([logged(10, 145), ...toDo(2, 10, 145)]);
    });

    it('Complete logs typed reps instead of the reps picked', async () => {
      await storeProgram(seededProgram());
      await renderPicker();
      await startDay(1);

      await press(screen.getByLabelText('Type reps for Bench Press set 1'));
      await typeInto('Reps for Bench Press set 1', '12');
      await complete(1, 'Bench Press');

      expect(loggedRow(1, 'Bench Press', '12 × 135 lbs')).toBeOnTheScreen();
    });

    it('Complete works on a set with no reps picked once reps are typed', async () => {
      await storeProgram(seededProgram());
      await renderPicker();
      await startDay(3);

      await press(screen.getByLabelText('Type reps for Pull-Up set 1'));
      expect(screen.getByLabelText('Complete set 1 of Pull-Up')).toBeDisabled();
      await typeInto('Reps for Pull-Up set 1', '7');
      expect(screen.getByLabelText('Complete set 1 of Pull-Up')).toBeEnabled();
      await complete(1, 'Pull-Up');

      expect(loggedRow(1, 'Pull-Up', '7 reps')).toBeOnTheScreen();
    });

    it('Complete with an empty reps field logs the reps picked', async () => {
      await storeProgram(seededProgram());
      await renderPicker();
      await startDay(1);

      await press(screen.getByLabelText('Type reps for Bench Press set 1'));
      await complete(1, 'Bench Press');

      expect(loggedRow(1, 'Bench Press', '10 × 135 lbs')).toBeOnTheScreen();
    });

    it('Complete with a typed weight that is not valid logs nothing and says why', async () => {
      await storeProgram(seededProgram());
      await renderPicker();
      await startDay(1);

      await openWeight(1, 'Bench Press');
      await typeInto('Weight for Bench Press set 1', 'heavy');
      await complete(1, 'Bench Press');

      expect(screen.getByLabelText('Weight for Bench Press set 1')).toHaveDisplayValue('heavy');
      expect(screen.getByText('Type a weight of 0 or more, or leave it empty for no weight.')).toBeOnTheScreen();
      expect(await savedSets()).toEqual(toDo(3, 10, 135));

      await typeInto('Weight for Bench Press set 1', '140');
      expect(screen.queryByText('Type a weight of 0 or more, or leave it empty for no weight.')).not.toBeOnTheScreen();
    });

    it('Complete with typed reps that are not valid logs nothing and says why', async () => {
      await storeProgram(seededProgram());
      await renderPicker();
      await startDay(1);

      await press(screen.getByLabelText('Type reps for Bench Press set 1'));
      await typeInto('Reps for Bench Press set 1', '2.5');
      await complete(1, 'Bench Press');

      expect(screen.getByText('Type a whole number of reps, 1 or more.')).toBeOnTheScreen();
      expect(await savedSets()).toEqual(toDo(3, 10, 135));
    });

    it('Add set keeps a typed weight', async () => {
      await storeProgram(seededProgram());
      await renderPicker();
      await startDay(1);

      await goTo(3, 'Bench Press');
      await openWeight(3, 'Bench Press');
      await typeInto('Weight for Bench Press set 3', '125');
      await press(screen.getByLabelText('Add a set of Bench Press'));

      expect(await savedSets()).toEqual([...toDo(2, 10, 135), ...toDo(2, 10, 125)]);
      expect(screen.getByLabelText('Complete set 1 of Bench Press')).toBeOnTheScreen();
      expect(screen.queryByLabelText(/^Weight for/)).not.toBeOnTheScreen();
    });

    it('going to another set keeps what was typed', async () => {
      await storeProgram(seededProgram());
      await renderPicker();
      await startDay(1);
      await complete(1, 'Bench Press');

      await press(screen.getByLabelText('Type reps for Bench Press set 2'));
      await typeInto('Reps for Bench Press set 2', '6');
      await goTo(1, 'Bench Press');

      expect(screen.getByLabelText('Done changing set 1 of Bench Press')).toBeOnTheScreen();
      expect(toDoRow(2, 'Bench Press', '6 × 135 lbs')).toBeOnTheScreen();
    });

    it('going to another set with a typed value that is not valid stays put and says why', async () => {
      await storeProgram(seededProgram());
      await renderPicker();
      await startDay(1);

      await openWeight(1, 'Bench Press');
      await typeInto('Weight for Bench Press set 1', '-5');
      await goTo(2, 'Bench Press');

      expect(screen.getByLabelText('Weight for Bench Press set 1')).toHaveDisplayValue('-5');
      expect(screen.getByText('Type a weight of 0 or more, or leave it empty for no weight.')).toBeOnTheScreen();
    });

    it('steps from the typed weight and closes the field, so Complete logs the stepped weight', async () => {
      await storeProgram(seededProgram());
      await renderPicker();
      await startDay(1);

      await openWeight(1, 'Bench Press');
      await typeInto('Weight for Bench Press set 1', '150');
      await press(screen.getByLabelText('More weight for Bench Press set 1'));
      await complete(1, 'Bench Press');

      expect(await savedSets()).toEqual([logged(10, 155), ...toDo(2, 10, 155)]);
    });

    it('a rep tapped after typing reps wins', async () => {
      await storeProgram(seededProgram());
      await renderPicker();
      await startDay(1);

      await press(screen.getByLabelText('Type reps for Bench Press set 1'));
      await typeInto('Reps for Bench Press set 1', '12');
      await pickReps(8, 'Bench Press', 1);
      expect(screen.queryByLabelText('Reps for Bench Press set 1')).not.toBeOnTheScreen();
      await complete(1, 'Bench Press');

      expect(loggedRow(1, 'Bench Press', '8 × 135 lbs')).toBeOnTheScreen();
    });

    it('opening the other field keeps what was typed', async () => {
      await storeProgram(seededProgram());
      await renderPicker();
      await startDay(1);

      await openWeight(1, 'Bench Press');
      await typeInto('Weight for Bench Press set 1', '150');
      await press(screen.getByLabelText('Type reps for Bench Press set 1'));

      expect(weightOf('bench-press', 1)).toHaveTextContent('150 lbs');
      expect(screen.getByLabelText('Reps for Bench Press set 1')).toHaveDisplayValue('');
    });

    it('tapping Other again keeps what was typed', async () => {
      await storeProgram(seededProgram());
      await renderPicker();
      await startDay(1);

      await press(screen.getByLabelText('Type reps for Bench Press set 1'));
      await typeInto('Reps for Bench Press set 1', '15');
      await press(screen.getByLabelText('Type reps for Bench Press set 1'));

      expect(screen.getByLabelText('Reps for Bench Press set 1')).toHaveDisplayValue('15');
    });
  });

  describe('resuming an unfinished workout', () => {
    it('keeps a logged set and a change to one not completed yet', async () => {
      await storeProgram(seededProgram());
      await renderPicker();
      await startDay(1);

      await pickReps(9, 'Bench Press', 1);
      await complete(1, 'Bench Press');
      await pickReps(8, 'Bench Press', 2);
      await press(screen.getByLabelText('More weight for Bench Press set 2'));

      expect(await savedSets()).toEqual([
        logged(9, 135),
        { reps: 8, weight: 140, done: false },
        { reps: 10, weight: 140, done: false },
      ]);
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
            sets: [logged(10, 135), logged(10, 135), logged(9, 135)],
          }),
          workoutExercise({
            exerciseId: 'squat',
            name: 'Squat',
            plannedSets: 2,
            plannedReps: 5,
            plannedWeight: 225,
            sets: [logged(5, 225), { reps: 4, weight: 230, done: false }],
          }),
        ],
      } satisfies Workout);

      await renderWorkout();

      expect(screen.queryByText('Pick a day')).not.toBeOnTheScreen();
      expect(screen.getByText('Day 1')).toBeOnTheScreen();
      expect(screen.getByTestId('workout-progress')).toHaveTextContent('4 of 5 sets · 1 of 2 exercises done');
      expect(loggedRow(1, 'Squat', '5 × 225 lbs')).toBeOnTheScreen();
      expect(screen.getByLabelText('4 reps for Squat set 2')).toBeSelected();
      expect(weightOf('squat', 2)).toHaveTextContent('230 lbs');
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
      expect(weightOf('bench-press', 1)).toHaveTextContent('135 lbs');
      expect(screen.queryByText('Set 4')).not.toBeOnTheScreen();
    });

    it.each([
      ['broken', '{"dayNumber": 1, "exercises": "no"}'],
      [
        'in the old format',
        JSON.stringify({
          dayNumber: 1,
          startedAt: '2026-02-01T09:00:00.000Z',
          exercises: [{ ...workoutExercise({ exerciseId: 'squat', name: 'Squat' }), sets: [], cards: [{ reps: 5, weight: 225 }] }],
        }),
      ],
    ])('shows the day picker when the saved unfinished workout is %s', async (_what, saved) => {
      await storeProgram(seededProgram());
      await AsyncStorage.setItem('currentWorkout', saved);

      await renderPicker();

      expect(screen.getByLabelText('Start Day 1')).toBeOnTheScreen();
    });
  });

  describe('finishing a workout', () => {
    it('asks before saving, with the logged and planned sets, and saves nothing yet', async () => {
      await storeProgram(seededProgram());
      await renderPicker();
      await startDay(1);
      await complete(1, 'Bench Press');
      await complete(2, 'Bench Press');

      await press(screen.getByLabelText('Finish workout'));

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
      await complete(1, 'Bench Press');
      await complete(2, 'Bench Press');

      await press(screen.getByLabelText('Finish workout'));
      await press(screen.getByLabelText('Save workout'));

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

    it('ignores a Complete tap made while the save is still being stored', async () => {
      await storeProgram(seededProgram());
      await renderPicker();
      await startDay(1);
      await complete(1, 'Bench Press');
      await press(screen.getByLabelText('Finish workout'));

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
        const saving = press(screen.getByLabelText('Save workout'));
        await atHold;
        // The Save press's act() scope closes on a later task. A second press
        // inside it would overlap the two scopes and leave React's act state
        // broken for every test after this one, so the tap waits for it.
        await new Promise((resolve) => setTimeout(resolve, 50));
        await press(screen.getByLabelText('Complete set 2 of Bench Press'));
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
      await complete(1, 'Bench Press');

      await press(screen.getByLabelText('Finish workout'));
      await press(screen.getByLabelText('Keep going'));

      expect(screen.getByLabelText('Finish workout')).toBeOnTheScreen();
      expect(screen.queryByLabelText('Save workout')).not.toBeOnTheScreen();
      expect(await getFinishedWorkouts()).toEqual([]);
    });

    it('with nothing logged, offers to discard instead of save', async () => {
      await storeProgram(seededProgram());
      await renderPicker();
      await startDay(1);

      await press(screen.getByLabelText('Finish workout'));

      expect(screen.getByText("No sets logged yet, so there's nothing to save.")).toBeOnTheScreen();
      expect(screen.queryByLabelText('Save workout')).not.toBeOnTheScreen();
      await press(screen.getByLabelText('Discard workout'));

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
      await complete(1, 'Bench Press');
      await press(screen.getByLabelText('Finish workout'));
      await press(screen.getByLabelText('Save workout'));
      await waitFor(() => {
        expect(screen.getByText('Workout saved')).toBeOnTheScreen();
      });

      await press(screen.getByLabelText('Done'));

      expect(mockBack).toHaveBeenCalled();
      expect(mockReplace).not.toHaveBeenCalled();
    });

    it('Done after saving goes home when there is nothing underneath', async () => {
      mockCanGoBack.mockReturnValue(false);
      await storeProgram(seededProgram());
      await renderPicker();
      await startDay(1);
      await complete(1, 'Bench Press');
      await press(screen.getByLabelText('Finish workout'));
      await press(screen.getByLabelText('Save workout'));
      await waitFor(() => {
        expect(screen.getByText('Workout saved')).toBeOnTheScreen();
      });

      await press(screen.getByLabelText('Done'));

      expect(mockReplace).toHaveBeenCalledWith('/');
      expect(mockBack).not.toHaveBeenCalled();
    });
  });

  describe('discarding a workout', () => {
    it('asks first, then returns to the day picker without saving anything', async () => {
      await storeProgram(seededProgram());
      await renderPicker();
      await startDay(1);
      await complete(1, 'Bench Press');

      await press(screen.getByLabelText('Discard workout'));
      expect(screen.getByText("Discard this workout? Its logged sets won't be saved.")).toBeOnTheScreen();
      expect(await getCurrentWorkout()).not.toBeNull();
      await press(screen.getByLabelText('Discard'));

      await waitFor(() => {
        expect(screen.getByText('Pick a day')).toBeOnTheScreen();
      });
      expect(await getCurrentWorkout()).toBeNull();
      expect(await getFinishedWorkouts()).toEqual([]);
    });
  });
});
