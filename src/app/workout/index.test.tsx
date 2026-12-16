import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';

import WorkoutScreen from './index';
import { weekStartOf } from '@/data/flexibleWeek';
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
  return { plannedSets: 3, plannedReps: 10, plannedWeight: 135, sets: [], cards: [], ...overrides };
}

/** `count` set cards at the same reps and weight. */
function cards(count: number, reps: number | null, weight: number | null) {
  return Array.from({ length: count }, () => ({ reps, weight }));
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

/** Taps `reps` on set card `set` of an exercise. Picks the reps; logs nothing. */
async function pickReps(reps: number, name: string, set: number) {
  await fireEvent.press(screen.getByLabelText(`${reps} ${reps === 1 ? 'rep' : 'reps'} for ${name} set ${set}`));
}

async function complete(set: number, name: string) {
  await fireEvent.press(screen.getByLabelText(`Complete set ${set} of ${name}`));
}

/** The number of the exercise's first set card: one more than its done cards. */
function firstCardNumber(name: string): number {
  return screen.queryAllByLabelText(new RegExp(`^Undo set \\d+ of ${name}$`)).length + 1;
}

/** Picks `reps` on the exercise's first set card and completes it. */
async function logReps(reps: number, name: string) {
  const set = firstCardNumber(name);
  await pickReps(reps, name, set);
  await complete(set, name);
}

function weightOf(exerciseId: string, set: number) {
  return screen.getByTestId(`workout-card-weight-${exerciseId}-${set}`);
}

function doneCard(exerciseId: string, set: number) {
  return screen.getByTestId(`workout-done-${exerciseId}-${set}`);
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
          sets: [],
          cards: cards(4, 10, 135),
        },
        {
          exerciseId: 'pull-up',
          name: 'Pull-Up',
          plannedSets: 2,
          plannedReps: null,
          plannedWeight: null,
          sets: [],
          cards: cards(2, null, null),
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
    it("opens the first exercise with its plan and one card per set, and saves an unfinished workout holding the day's plan", async () => {
      await storeProgram(seededProgram());
      await renderPicker();

      await startDay(1);

      expect(screen.getByText('Plan: 3 sets · 10 reps · 135 lbs')).toBeOnTheScreen();
      expect(screen.getByText('Set 1')).toBeOnTheScreen();
      expect(screen.getByText('Set 2')).toBeOnTheScreen();
      expect(screen.getByText('Set 3')).toBeOnTheScreen();
      expect(screen.queryByText('Set 4')).not.toBeOnTheScreen();
      for (const set of [1, 2, 3]) {
        expect(weightOf('bench-press', set)).toHaveTextContent('135 lbs');
        expect(screen.getByLabelText(`10 reps for Bench Press set ${set}`)).toBeSelected();
      }
      const saved = await getCurrentWorkout();
      expect(saved?.dayNumber).toBe(1);
      expect(saved?.exercises).toEqual([
        {
          exerciseId: 'bench-press',
          name: 'Bench Press',
          plannedSets: 3,
          plannedReps: 10,
          plannedWeight: 135,
          sets: [],
          cards: cards(3, 10, 135),
        },
        {
          exerciseId: 'squat',
          name: 'Squat',
          plannedSets: 2,
          plannedReps: 5,
          plannedWeight: 225,
          sets: [],
          cards: cards(2, 5, 225),
        },
      ]);
    });

    it('shows dashes, No weight, no reps picked and a disabled Complete for an exercise whose plan has no reps or weight', async () => {
      await storeProgram(seededProgram());
      await renderPicker();

      await startDay(3);

      expect(screen.getByText('Plan: 4 sets · — reps · — lbs')).toBeOnTheScreen();
      for (const set of [1, 2, 3, 4]) {
        expect(weightOf('pull-up', set)).toHaveTextContent('No weight');
        expect(screen.getByLabelText(`Complete set ${set} of Pull-Up`)).toBeDisabled();
      }
      for (const reps of [8, 9, 10, 11, 12]) {
        expect(screen.getByLabelText(`${reps} reps for Pull-Up set 1`)).not.toBeSelected();
      }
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

      await complete(1, 'Bench Press');
      await complete(2, 'Bench Press');

      expect(screen.getByTestId('workout-progress')).toHaveTextContent('Day 1 · 2 of 5 sets · 1 of 2 exercises done');
      expect(screen.getByTestId('workout-status-bench-press')).toHaveTextContent('Done · 2 of 2 sets');
      expect(screen.getByTestId('workout-status-squat')).toHaveTextContent('0 of 3 sets');
      expect(doneCard('bench-press', 1)).toBeOnTheScreen();
      expect(doneCard('bench-press', 2)).toBeOnTheScreen();
      expect(screen.queryByLabelText(/^Complete set \d+ of Bench Press$/)).not.toBeOnTheScreen();
      expect(screen.getByLabelText('Add a set of Bench Press')).toBeOnTheScreen();
      expect(screen.queryByLabelText('Complete set 1 of Squat')).not.toBeOnTheScreen();
    });

    it('opens a tapped exercise and closes the one that was open', async () => {
      await storeProgram(seededProgram());
      await renderPicker();
      await startDay(1);

      await fireEvent.press(screen.getByText('Squat'));

      expect(screen.getByLabelText('Complete set 1 of Squat')).toBeOnTheScreen();
      expect(screen.queryByLabelText('Complete set 1 of Bench Press')).not.toBeOnTheScreen();
    });

    it('closes the open exercise when its row is tapped', async () => {
      await storeProgram(seededProgram());
      await renderPicker();
      await startDay(1);

      await fireEvent.press(screen.getByText('Bench Press'));

      expect(screen.queryByLabelText('Complete set 1 of Bench Press')).not.toBeOnTheScreen();
      expect(screen.queryByLabelText('Complete set 1 of Squat')).not.toBeOnTheScreen();
      expect(screen.getByTestId('workout-status-bench-press')).toHaveTextContent('0 of 3 sets');
    });
  });

  describe('logging sets and reps', () => {
    it('picking reps marks them on that card only and logs nothing', async () => {
      await storeProgram(seededProgram());
      await renderPicker();
      await startDay(1);

      await pickReps(9, 'Bench Press', 1);

      expect(screen.getByLabelText('9 reps for Bench Press set 1')).toBeSelected();
      expect(screen.getByLabelText('10 reps for Bench Press set 1')).not.toBeSelected();
      expect(screen.getByLabelText('10 reps for Bench Press set 2')).toBeSelected();
      expect(screen.getByTestId('workout-status-bench-press')).toHaveTextContent('0 of 3 sets');
      expect(screen.queryByLabelText(/^Undo set/)).not.toBeOnTheScreen();
      expect((await getCurrentWorkout())?.exercises[0].sets).toEqual([]);
    });

    it("Complete logs the card's reps and weight as a green done card, and the rest of the cards stay", async () => {
      await storeProgram(seededProgram());
      await renderPicker();
      await startDay(1);

      await pickReps(9, 'Bench Press', 1);
      await complete(1, 'Bench Press');

      expect(doneCard('bench-press', 1)).toHaveTextContent('Set 1 · 9 × 135 lbs');
      expect(screen.getByTestId('workout-status-bench-press')).toHaveTextContent('1 of 3 sets');
      expect(screen.queryByLabelText('Complete set 1 of Bench Press')).not.toBeOnTheScreen();
      expect(screen.getByLabelText('Complete set 2 of Bench Press')).toBeOnTheScreen();
      expect(screen.getByLabelText('Complete set 3 of Bench Press')).toBeOnTheScreen();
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

      expect(doneCard('pull-up', 1)).toHaveTextContent('Set 1 · 8 reps');
    });

    it('typed reps from Other become the card\'s reps, shown after the five and marked, without logging', async () => {
      await storeProgram(seededProgram());
      await renderPicker();
      await startDay(1);

      await fireEvent.press(screen.getByLabelText('Type reps for Bench Press set 1'));
      await fireEvent.changeText(screen.getByLabelText('Reps for Bench Press set 1'), '15');
      await fireEvent.press(screen.getByLabelText('Set reps for Bench Press set 1'));

      expect(screen.getByLabelText('15 reps for Bench Press set 1')).toBeSelected();
      expect(screen.getByLabelText('10 reps for Bench Press set 1')).not.toBeSelected();
      expect(screen.queryByLabelText('Reps for Bench Press set 1')).not.toBeOnTheScreen();
      expect(screen.getByTestId('workout-status-bench-press')).toHaveTextContent('0 of 3 sets');
      await complete(1, 'Bench Press');
      expect(doneCard('bench-press', 1)).toHaveTextContent('Set 1 · 15 × 135 lbs');
    });

    it("sets typed reps from the keyboard's Done key", async () => {
      await storeProgram(seededProgram());
      await renderPicker();
      await startDay(1);

      await fireEvent.press(screen.getByLabelText('Type reps for Bench Press set 2'));
      await fireEvent.changeText(screen.getByLabelText('Reps for Bench Press set 2'), '6');
      await fireEvent(screen.getByLabelText('Reps for Bench Press set 2'), 'submitEditing');

      expect(screen.getByLabelText('6 reps for Bench Press set 2')).toBeSelected();
      expect(screen.queryByLabelText('Reps for Bench Press set 2')).not.toBeOnTheScreen();
    });

    it('changes nothing and keeps the field open for typed reps of 0', async () => {
      await storeProgram(seededProgram());
      await renderPicker();
      await startDay(1);

      await fireEvent.press(screen.getByLabelText('Type reps for Bench Press set 1'));
      await fireEvent.changeText(screen.getByLabelText('Reps for Bench Press set 1'), '0');
      await fireEvent.press(screen.getByLabelText('Set reps for Bench Press set 1'));

      expect(screen.getByLabelText('Reps for Bench Press set 1')).toBeOnTheScreen();
      expect(screen.getByLabelText('10 reps for Bench Press set 1')).toBeSelected();
      expect(screen.queryByLabelText('0 reps for Bench Press set 1')).not.toBeOnTheScreen();
    });

    it('opens no text field until one is asked for', async () => {
      await storeProgram(seededProgram());
      await renderPicker();
      await startDay(1);

      expect(screen.queryByLabelText('Reps for Bench Press set 1')).not.toBeOnTheScreen();
      expect(screen.queryByLabelText('Weight for Bench Press set 1')).not.toBeOnTheScreen();
    });

    it('completes cards out of order, numbering done cards in the order completed', async () => {
      await storeProgram(seededProgram());
      await renderPicker();
      await startDay(1);

      await pickReps(8, 'Bench Press', 2);
      await complete(2, 'Bench Press');

      expect(doneCard('bench-press', 1)).toHaveTextContent('Set 1 · 8 × 135 lbs');
      expect(screen.getByLabelText('10 reps for Bench Press set 2')).toBeSelected();
      expect(screen.getByLabelText('10 reps for Bench Press set 3')).toBeSelected();
      expect(screen.queryByLabelText('Complete set 4 of Bench Press')).not.toBeOnTheScreen();
    });

    it('Add set adds a card at the last set, and logs past the planned sets', async () => {
      await storeProgram(seededProgram());
      await renderPicker();
      await startDay(1);

      await logReps(10, 'Bench Press');
      await logReps(9, 'Bench Press');
      await logReps(8, 'Bench Press');
      await fireEvent.press(screen.getByLabelText('Add a set of Bench Press'));

      expect(screen.getByLabelText('8 reps for Bench Press set 4')).toBeSelected();
      expect(weightOf('bench-press', 4)).toHaveTextContent('135 lbs');
      await complete(4, 'Bench Press');
      expect(screen.getByTestId('workout-status-bench-press')).toHaveTextContent('Done · 4 of 3 sets');
      expect(doneCard('bench-press', 4)).toHaveTextContent('Set 4 · 8 × 135 lbs');
    });

    it('Undo takes back any set and puts it back as the first card with its reps and weight', async () => {
      await storeProgram(seededProgram());
      await renderPicker();
      await startDay(1);
      await logReps(10, 'Bench Press');
      await logReps(8, 'Bench Press');

      await fireEvent.press(screen.getByLabelText('Undo set 1 of Bench Press'));

      expect(doneCard('bench-press', 1)).toHaveTextContent('Set 1 · 8 × 135 lbs');
      expect(screen.queryByTestId('workout-done-bench-press-2')).not.toBeOnTheScreen();
      expect(screen.getByLabelText('10 reps for Bench Press set 2')).toBeSelected();
      expect(weightOf('bench-press', 2)).toHaveTextContent('135 lbs');
      expect(screen.getByLabelText('Complete set 3 of Bench Press')).toBeOnTheScreen();
      expect(screen.getByTestId('workout-status-bench-press')).toHaveTextContent('1 of 3 sets');
      expect((await getCurrentWorkout())?.exercises[0].sets).toEqual([{ reps: 8, weight: 135 }]);
    });
  });

  describe('logging weight', () => {
    it("steps a card's weight by 5 lbs, carries it to the later cards, and completes at the new weight", async () => {
      await storeProgram(seededProgram());
      await renderPicker();
      await startDay(1);

      await fireEvent.press(screen.getByLabelText('More weight for Bench Press set 1'));
      await fireEvent.press(screen.getByLabelText('More weight for Bench Press set 1'));
      await complete(1, 'Bench Press');

      expect(doneCard('bench-press', 1)).toHaveTextContent('Set 1 · 10 × 145 lbs');
      expect(weightOf('bench-press', 2)).toHaveTextContent('145 lbs');
      expect(weightOf('bench-press', 3)).toHaveTextContent('145 lbs');
    });

    it('changes the later cards but not the earlier ones', async () => {
      await storeProgram(seededProgram());
      await renderPicker();
      await startDay(1);

      await fireEvent.press(screen.getByLabelText('Less weight for Bench Press set 2'));

      expect(weightOf('bench-press', 1)).toHaveTextContent('135 lbs');
      expect(weightOf('bench-press', 2)).toHaveTextContent('130 lbs');
      expect(weightOf('bench-press', 3)).toHaveTextContent('130 lbs');
    });

    it('keeps logged sets at the weight they were completed at', async () => {
      await storeProgram(seededProgram());
      await renderPicker();
      await startDay(1);
      await complete(1, 'Bench Press');

      await fireEvent.press(screen.getByLabelText('Less weight for Bench Press set 2'));

      expect(doneCard('bench-press', 1)).toHaveTextContent('Set 1 · 10 × 135 lbs');
      expect(weightOf('bench-press', 2)).toHaveTextContent('130 lbs');
    });

    it('disables − with no weight, and + makes it 5 lbs', async () => {
      await storeProgram(seededProgram());
      await renderPicker();
      await startDay(3);

      expect(screen.getByLabelText('Less weight for Pull-Up set 1')).toBeDisabled();
      await fireEvent.press(screen.getByLabelText('More weight for Pull-Up set 1'));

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

      await fireEvent.press(screen.getByLabelText('Type weight for Bench Press set 1'));
      expect(screen.getByLabelText('Weight for Bench Press set 1')).toHaveDisplayValue('135');
      await fireEvent.changeText(screen.getByLabelText('Weight for Bench Press set 1'), '137,5');
      await fireEvent.press(screen.getByLabelText('Set weight for Bench Press set 1'));

      expect(weightOf('bench-press', 1)).toHaveTextContent('137.5 lbs');
      expect(screen.queryByLabelText('Weight for Bench Press set 1')).not.toBeOnTheScreen();
    });

    it('changes nothing and keeps the field open for a typed weight that is not a number', async () => {
      await storeProgram(seededProgram());
      await renderPicker();
      await startDay(1);

      await fireEvent.press(screen.getByLabelText('Type weight for Bench Press set 1'));
      await fireEvent.changeText(screen.getByLabelText('Weight for Bench Press set 1'), 'heavy');
      await fireEvent.press(screen.getByLabelText('Set weight for Bench Press set 1'));

      expect(screen.getByLabelText('Weight for Bench Press set 1')).toBeOnTheScreen();
      expect(weightOf('bench-press', 1)).toHaveTextContent('135 lbs');
    });

    it('makes a cleared typed weight No weight, and the completed set reads as reps only', async () => {
      await storeProgram(seededProgram());
      await renderPicker();
      await startDay(1);

      await fireEvent.press(screen.getByLabelText('Type weight for Bench Press set 1'));
      await fireEvent.changeText(screen.getByLabelText('Weight for Bench Press set 1'), '');
      await fireEvent.press(screen.getByLabelText('Set weight for Bench Press set 1'));
      expect(weightOf('bench-press', 1)).toHaveTextContent('No weight');
      await complete(1, 'Bench Press');

      expect(doneCard('bench-press', 1)).toHaveTextContent('Set 1 · 10 reps');
    });
  });

  describe('a typed value that was not Set', () => {
    async function typeInto(label: string, text: string) {
      await fireEvent.changeText(screen.getByLabelText(label), text);
    }

    it('Complete logs a typed weight and carries it to the later cards', async () => {
      await storeProgram(seededProgram());
      await renderPicker();
      await startDay(1);

      await fireEvent.press(screen.getByLabelText('Type weight for Bench Press set 1'));
      await typeInto('Weight for Bench Press set 1', '145');
      await complete(1, 'Bench Press');

      expect(doneCard('bench-press', 1)).toHaveTextContent('Set 1 · 10 × 145 lbs');
      expect(weightOf('bench-press', 2)).toHaveTextContent('145 lbs');
      expect(screen.queryByLabelText('Weight for Bench Press set 1')).not.toBeOnTheScreen();
      expect((await getCurrentWorkout())?.exercises[0].sets).toEqual([{ reps: 10, weight: 145 }]);
    });

    it('Complete logs typed reps instead of the reps picked', async () => {
      await storeProgram(seededProgram());
      await renderPicker();
      await startDay(1);

      await fireEvent.press(screen.getByLabelText('Type reps for Bench Press set 1'));
      await typeInto('Reps for Bench Press set 1', '12');
      await complete(1, 'Bench Press');

      expect(doneCard('bench-press', 1)).toHaveTextContent('Set 1 · 12 × 135 lbs');
    });

    it('Complete works on a set with no reps picked once reps are typed', async () => {
      await storeProgram(seededProgram());
      await renderPicker();
      await startDay(3);

      await fireEvent.press(screen.getByLabelText('Type reps for Pull-Up set 1'));
      expect(screen.getByLabelText('Complete set 1 of Pull-Up')).toBeDisabled();
      await typeInto('Reps for Pull-Up set 1', '7');
      expect(screen.getByLabelText('Complete set 1 of Pull-Up')).toBeEnabled();
      await complete(1, 'Pull-Up');

      expect(doneCard('pull-up', 1)).toHaveTextContent('Set 1 · 7 reps');
    });

    it('Complete with an empty reps field logs the reps picked', async () => {
      await storeProgram(seededProgram());
      await renderPicker();
      await startDay(1);

      await fireEvent.press(screen.getByLabelText('Type reps for Bench Press set 1'));
      await complete(1, 'Bench Press');

      expect(doneCard('bench-press', 1)).toHaveTextContent('Set 1 · 10 × 135 lbs');
    });

    it('Complete with a typed weight that is not valid logs nothing and says why', async () => {
      await storeProgram(seededProgram());
      await renderPicker();
      await startDay(1);

      await fireEvent.press(screen.getByLabelText('Type weight for Bench Press set 1'));
      await typeInto('Weight for Bench Press set 1', 'heavy');
      await complete(1, 'Bench Press');

      expect(screen.queryByTestId('workout-done-bench-press-1')).not.toBeOnTheScreen();
      expect(screen.getByLabelText('Weight for Bench Press set 1')).toHaveDisplayValue('heavy');
      expect(screen.getByText('Type a weight of 0 or more, or leave it empty for no weight.')).toBeOnTheScreen();
      expect((await getCurrentWorkout())?.exercises[0].sets).toEqual([]);

      await typeInto('Weight for Bench Press set 1', '140');
      expect(screen.queryByText('Type a weight of 0 or more, or leave it empty for no weight.')).not.toBeOnTheScreen();
    });

    it('Complete with typed reps that are not valid logs nothing and says why', async () => {
      await storeProgram(seededProgram());
      await renderPicker();
      await startDay(1);

      await fireEvent.press(screen.getByLabelText('Type reps for Bench Press set 1'));
      await typeInto('Reps for Bench Press set 1', '0');
      await complete(1, 'Bench Press');

      expect(screen.queryByTestId('workout-done-bench-press-1')).not.toBeOnTheScreen();
      expect(screen.getByText('Type a whole number of reps, 1 or more.')).toBeOnTheScreen();
    });

    it('Set with a value that is not valid says why', async () => {
      await storeProgram(seededProgram());
      await renderPicker();
      await startDay(1);

      await fireEvent.press(screen.getByLabelText('Type reps for Bench Press set 1'));
      await typeInto('Reps for Bench Press set 1', '2.5');
      await fireEvent.press(screen.getByLabelText('Set reps for Bench Press set 1'));

      expect(screen.getByText('Type a whole number of reps, 1 or more.')).toBeOnTheScreen();
    });

    it('Add set keeps a typed weight', async () => {
      await storeProgram(seededProgram());
      await renderPicker();
      await startDay(1);

      await fireEvent.press(screen.getByLabelText('Type weight for Bench Press set 3'));
      await typeInto('Weight for Bench Press set 3', '125');
      await fireEvent.press(screen.getByLabelText('Add a set of Bench Press'));

      expect(weightOf('bench-press', 2)).toHaveTextContent('135 lbs');
      expect(weightOf('bench-press', 3)).toHaveTextContent('125 lbs');
      expect(weightOf('bench-press', 4)).toHaveTextContent('125 lbs');
      expect(screen.queryByLabelText('Weight for Bench Press set 3')).not.toBeOnTheScreen();
    });

    it('Undo keeps typed reps on the card they were typed for', async () => {
      await storeProgram(seededProgram());
      await renderPicker();
      await startDay(1);
      await logReps(10, 'Bench Press');

      await fireEvent.press(screen.getByLabelText('Type reps for Bench Press set 2'));
      await typeInto('Reps for Bench Press set 2', '6');
      await fireEvent.press(screen.getByLabelText('Undo set 1 of Bench Press'));

      expect(screen.getByLabelText('10 reps for Bench Press set 1')).toBeSelected();
      expect(screen.getByLabelText('6 reps for Bench Press set 2')).toBeSelected();
    });

    it('steps from the typed weight and closes the field, so Complete logs the stepped weight', async () => {
      await storeProgram(seededProgram());
      await renderPicker();
      await startDay(1);

      await fireEvent.press(screen.getByLabelText('Type weight for Bench Press set 1'));
      await fireEvent.press(screen.getByLabelText('More weight for Bench Press set 1'));
      await fireEvent.press(screen.getByLabelText('More weight for Bench Press set 1'));
      await complete(1, 'Bench Press');

      expect(doneCard('bench-press', 1)).toHaveTextContent('Set 1 · 10 × 145 lbs');
      expect(weightOf('bench-press', 2)).toHaveTextContent('145 lbs');
    });

    it('a step on a later card while a field is open is not undone by Complete', async () => {
      await storeProgram(seededProgram());
      await renderPicker();
      await startDay(1);

      await fireEvent.press(screen.getByLabelText('More weight for Bench Press set 2'));
      await fireEvent.press(screen.getByLabelText('Type weight for Bench Press set 1'));
      await fireEvent.press(screen.getByLabelText('More weight for Bench Press set 2'));
      await complete(2, 'Bench Press');

      expect(doneCard('bench-press', 1)).toHaveTextContent('Set 1 · 10 × 145 lbs');
      // The card that was set 1 is now numbered after the logged set.
      expect(weightOf('bench-press', 2)).toHaveTextContent('135 lbs');
    });

    it('a rep tapped after typing reps wins', async () => {
      await storeProgram(seededProgram());
      await renderPicker();
      await startDay(1);

      await fireEvent.press(screen.getByLabelText('Type reps for Bench Press set 1'));
      await typeInto('Reps for Bench Press set 1', '12');
      await pickReps(8, 'Bench Press', 1);
      expect(screen.queryByLabelText('Reps for Bench Press set 1')).not.toBeOnTheScreen();
      await complete(1, 'Bench Press');

      expect(doneCard('bench-press', 1)).toHaveTextContent('Set 1 · 8 × 135 lbs');
    });

    it('opening another field keeps what was typed, and fills in the carried weight', async () => {
      await storeProgram(seededProgram());
      await renderPicker();
      await startDay(1);

      await fireEvent.press(screen.getByLabelText('Type weight for Bench Press set 1'));
      await typeInto('Weight for Bench Press set 1', '150');
      await fireEvent.press(screen.getByLabelText('Type weight for Bench Press set 2'));

      expect(weightOf('bench-press', 1)).toHaveTextContent('150 lbs');
      expect(screen.getByLabelText('Weight for Bench Press set 2')).toHaveDisplayValue('150');
      expect(screen.queryByLabelText('Weight for Bench Press set 1')).not.toBeOnTheScreen();
    });

    it('tapping Type again on the open field keeps what was typed', async () => {
      await storeProgram(seededProgram());
      await renderPicker();
      await startDay(1);

      await fireEvent.press(screen.getByLabelText('Type weight for Bench Press set 1'));
      await typeInto('Weight for Bench Press set 1', '150');
      await fireEvent.press(screen.getByLabelText('Type weight for Bench Press set 1'));

      expect(screen.getByLabelText('Weight for Bench Press set 1')).toHaveDisplayValue('150');
    });

    it('Undo with a typed value that is not valid takes nothing back and says why', async () => {
      await storeProgram(seededProgram());
      await renderPicker();
      await startDay(1);
      await logReps(10, 'Bench Press');

      await fireEvent.press(screen.getByLabelText('Type weight for Bench Press set 2'));
      await typeInto('Weight for Bench Press set 2', '-5');
      await fireEvent.press(screen.getByLabelText('Undo set 1 of Bench Press'));

      expect(doneCard('bench-press', 1)).toHaveTextContent('Set 1 · 10 × 135 lbs');
      expect(screen.getByText('Type a weight of 0 or more, or leave it empty for no weight.')).toBeOnTheScreen();
    });
  });

  describe('resuming an unfinished workout', () => {
    it('saves every tap to the unfinished workout', async () => {
      await storeProgram(seededProgram());
      await renderPicker();
      await startDay(1);

      await pickReps(9, 'Bench Press', 1);
      await complete(1, 'Bench Press');

      const saved = await getCurrentWorkout();
      expect(saved?.exercises[0].sets).toEqual([{ reps: 9, weight: 135 }]);
      expect(saved?.exercises[0].cards).toEqual(cards(2, 10, 135));
    });

    it('saves reps and weight picked on a card before it is completed', async () => {
      await storeProgram(seededProgram());
      await renderPicker();
      await startDay(1);

      await pickReps(8, 'Bench Press', 1);
      await fireEvent.press(screen.getByLabelText('More weight for Bench Press set 1'));

      const saved = await getCurrentWorkout();
      expect(saved?.exercises[0].sets).toEqual([]);
      expect(saved?.exercises[0].cards[0]).toEqual({ reps: 8, weight: 140 });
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
            sets: [{ reps: 5, weight: 225 }],
            cards: [{ reps: 4, weight: 230 }],
          }),
        ],
      } satisfies Workout);

      await renderWorkout();

      expect(screen.queryByText('Pick a day')).not.toBeOnTheScreen();
      expect(screen.getByTestId('workout-progress')).toHaveTextContent('Day 1 · 4 of 5 sets · 1 of 2 exercises done');
      expect(doneCard('squat', 1)).toHaveTextContent('Set 1 · 5 × 225 lbs');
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
        exercises: [workoutExercise({ exerciseId: 'bench-press', name: 'Bench Press', cards: cards(3, 10, 135) })],
      } satisfies Workout);

      await renderWorkout();

      expect(screen.getByText('Plan: 3 sets · 10 reps · 135 lbs')).toBeOnTheScreen();
      expect(weightOf('bench-press', 1)).toHaveTextContent('135 lbs');
      expect(screen.queryByText('Set 4')).not.toBeOnTheScreen();
    });

    it('rebuilds the cards of a workout saved before set cards, instead of dropping it', async () => {
      await storeProgram(seededProgram());
      const { cards: _cards, ...old } = workoutExercise({
        exerciseId: 'bench-press',
        name: 'Bench Press',
        sets: [{ reps: 10, weight: 135 }],
      });
      await storeWorkout({ dayNumber: 1, startedAt: '2026-02-01T09:00:00.000Z', exercises: [{ ...old, weight: 140 }] });

      await renderWorkout();

      expect(doneCard('bench-press', 1)).toHaveTextContent('Set 1 · 10 × 135 lbs');
      expect(weightOf('bench-press', 2)).toHaveTextContent('140 lbs');
      expect(weightOf('bench-press', 3)).toHaveTextContent('140 lbs');
      expect(screen.queryByText('Set 4')).not.toBeOnTheScreen();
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

    it('ignores a Complete tap made while the save is still being stored', async () => {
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
        await fireEvent.press(screen.getByLabelText('Complete set 2 of Bench Press'));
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
