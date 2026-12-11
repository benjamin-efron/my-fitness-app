import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react-native';

import HistoryScreen from './index';
import type { FinishedWorkout, WorkoutExercise } from '@/data/workout';

jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock')
);

// "Now" is fixed at Thursday, December 10, 2026, around midday local time,
// through the one place the screen reads the time from.
jest.mock('@/data/clock', () => ({
  currentTime: () => new Date(2026, 11, 10, 12),
}));

const mockPush = jest.fn();

// Captures the latest callback the screen registers via `useFocusEffect`,
// so a test can simulate coming back to the screen without remounting it,
// as in `workout/index.test.tsx`.
let mockRunFocusEffect: () => void = () => {};

jest.mock('expo-router', () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports -- inline require keeps this factory self-contained per Jest's module-mocking convention
  const ReactActual = require('react');
  return {
    router: {
      push: (...args: unknown[]) => mockPush(...args),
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

const NAMES: Record<string, string> = { 'bench-press': 'Bench Press', squat: 'Squat', 'pull-up': 'Pull-Up' };

/** A local time, so the tests pass in any time zone. */
function local(month: number, day: number, hour = 18, minute = 0, year = 2026): string {
  return new Date(year, month - 1, day, hour, minute).toISOString();
}

type Logged = { exerciseId: string; sets: number; plannedSets?: number };

function exercise({ exerciseId, sets, plannedSets = 3 }: Logged): WorkoutExercise {
  return {
    exerciseId,
    name: NAMES[exerciseId] ?? exerciseId,
    plannedSets,
    plannedReps: 10,
    plannedWeight: 100,
    weight: 100,
    sets: Array.from({ length: sets }, () => ({ reps: 10, weight: 100 })),
  };
}

function finished(startedAt: string, logged: Logged[] = [{ exerciseId: 'bench-press', sets: 3 }]): FinishedWorkout {
  return { dayNumber: 1, startedAt, finishedAt: startedAt, exercises: logged.map(exercise) };
}

async function storeFinished(workouts: unknown) {
  await AsyncStorage.setItem('workouts', JSON.stringify(workouts));
}

async function renderHistory() {
  await render(<HistoryScreen />);
  await waitFor(() => {
    expect(screen.getByTestId('history-summary')).toBeOnTheScreen();
  });
}

async function renderEmpty() {
  await render(<HistoryScreen />);
  await waitFor(() => {
    expect(screen.getByText('No workouts yet. Finished workouts show up here, week by week.')).toBeOnTheScreen();
  });
}

/** The weeks and gaps, top to bottom, by the Monday each starts on. */
function entryIds() {
  return screen.getAllByTestId(/^history-(week|gap)-/).map((entry) => entry.props.testID);
}

function week(key: string) {
  return within(screen.getByTestId(`history-week-${key}`));
}

async function openDrillIn(date: string) {
  await fireEvent.press(screen.getByRole('button', { name: `Show muscle groups for the week of ${date}` }));
}

async function closeDrillIn() {
  await fireEvent.press(screen.getByRole('button', { name: 'Done' }));
}

/** The texts in a drill-in row, top to bottom. */
function rowTexts(muscleGroup: string) {
  return within(screen.getByTestId(`drill-in-row-${muscleGroup}`))
    .getAllByText(/./)
    .map((element) => element.props.children);
}

describe('HistoryScreen (/history)', () => {
  afterEach(async () => {
    await AsyncStorage.clear();
    jest.clearAllMocks();
  });

  describe('no workouts yet', () => {
    it('says there are no workouts yet and offers Start workout, which pushes /workout', async () => {
      await renderEmpty();

      await fireEvent.press(screen.getByRole('button', { name: 'Start workout' }));

      expect(mockPush).toHaveBeenCalledWith('/workout');
      expect(screen.queryByTestId('history-summary')).not.toBeOnTheScreen();
    });

    it('shows the same empty state when the saved list is not a list', async () => {
      await storeFinished({ not: 'a list' });

      await renderEmpty();
    });

    it('shows the empty state when no workout has a readable start', async () => {
      await storeFinished([finished('not a date')]);

      await renderEmpty();
    });
  });

  describe('reading finished workouts', () => {
    it('counts a workout finished while away when the screen comes back into view', async () => {
      await storeFinished([finished(local(12, 7))]);
      await renderHistory();
      expect(screen.getByTestId('history-summary')).toHaveTextContent('1 workout in 1 week');

      await storeFinished([finished(local(12, 7)), finished(local(12, 9))]);
      await act(async () => {
        mockRunFocusEffect();
      });

      await waitFor(() => {
        expect(screen.getByTestId('history-summary')).toHaveTextContent('2 workouts in 1 week');
      });
    });

    it('changes no saved data, even after opening and closing a week', async () => {
      await storeFinished([finished(local(11, 17)), finished(local(12, 7))]);
      const before = await AsyncStorage.getItem('workouts');
      jest.mocked(AsyncStorage.setItem).mockClear();

      await renderHistory();
      await openDrillIn('Dec 7');
      await closeDrillIn();

      expect(await AsyncStorage.getItem('workouts')).toBe(before);
      expect(await AsyncStorage.getAllKeys()).toEqual(['workouts']);
      expect(AsyncStorage.setItem).not.toHaveBeenCalled();
      expect(AsyncStorage.removeItem).not.toHaveBeenCalled();
    });
  });

  describe('weeks', () => {
    it('lists weeks newest first, with the empty weeks between as one line, and counts them at the top', async () => {
      await storeFinished([finished(local(11, 17)), finished(local(12, 7))]);

      await renderHistory();

      expect(entryIds()).toEqual(['history-week-2026-12-07', 'history-gap-2026-11-23', 'history-week-2026-11-16']);
      expect(screen.getByTestId('history-summary')).toHaveTextContent('2 workouts in 4 weeks');
    });

    it('counts a workout late on Sunday in that week, and one just after midnight on Monday in the next', async () => {
      await storeFinished([finished(local(12, 6, 23, 30)), finished(local(12, 7, 0, 30))]);

      await renderHistory();

      expect(week('2026-11-30').getByLabelText('Sunday, Dec 6: worked out')).toBeOnTheScreen();
      expect(week('2026-11-30').getAllByLabelText(/: worked out$/)).toHaveLength(1);
      expect(week('2026-12-07').getByLabelText('Monday, Dec 7: worked out')).toBeOnTheScreen();
      expect(week('2026-12-07').getAllByLabelText(/: worked out$/)).toHaveLength(1);
    });

    it('starts with an empty line for this week when nothing was done in it yet', async () => {
      await storeFinished([finished(local(12, 2))]);

      await renderHistory();

      expect(entryIds()).toEqual(['history-gap-2026-12-07', 'history-week-2026-11-30']);
      const gap = within(screen.getByTestId('history-gap-2026-12-07'));
      expect(gap.getByText('No workouts for 1 week')).toBeOnTheScreen();
      expect(gap.getByText('Dec 7 – Dec 13')).toBeOnTheScreen();
    });

    it('leaves out a workout whose start is not a readable time', async () => {
      await storeFinished([finished('not a date'), finished(local(12, 8), [{ exerciseId: 'bench-press', sets: 2 }])]);

      await renderHistory();

      expect(screen.getByTestId('history-summary')).toHaveTextContent('1 workout in 1 week');
      expect(week('2026-12-07').getByText('1 workout · 2 sets')).toBeOnTheScreen();
    });
  });

  describe('week card', () => {
    it("shows the week's title, workouts and sets, and which days were worked out", async () => {
      await storeFinished([
        finished(local(12, 7), [
          { exerciseId: 'bench-press', sets: 3 },
          { exerciseId: 'squat', sets: 2 },
        ]),
        finished(local(12, 9), [{ exerciseId: 'pull-up', sets: 4 }]),
      ]);

      await renderHistory();

      const card = week('2026-12-07');
      expect(card.getByText('Week of Dec 7')).toBeOnTheScreen();
      expect(card.getByText('2 workouts · 9 sets')).toBeOnTheScreen();
      expect(card.getByLabelText('Monday, Dec 7: worked out')).toBeOnTheScreen();
      expect(card.getByLabelText('Wednesday, Dec 9: worked out')).toBeOnTheScreen();
      expect(card.getByLabelText('Tuesday, Dec 8: no workout')).toBeOnTheScreen();
      expect(card.getAllByLabelText(/: no workout$/)).toHaveLength(5);
    });

    it('fills in one day once for two workouts on it', async () => {
      await storeFinished([finished(local(12, 4, 7)), finished(local(12, 4, 19))]);

      await renderHistory();

      const card = week('2026-11-30');
      expect(card.getByText('2 workouts · 6 sets')).toBeOnTheScreen();
      expect(card.getAllByLabelText(/: worked out$/)).toHaveLength(1);
      expect(card.getByLabelText('Friday, Dec 4: worked out')).toBeOnTheScreen();
    });

    it('reads one workout and one set in the singular', async () => {
      await storeFinished([finished(local(12, 8), [{ exerciseId: 'squat', sets: 1 }])]);

      await renderHistory();

      expect(week('2026-12-07').getByText('1 workout · 1 set')).toBeOnTheScreen();
    });

    it('adds the year to a week in another year', async () => {
      await storeFinished([finished(local(12, 30, 18, 0, 2025)), finished(local(12, 8))]);

      await renderHistory();

      expect(week('2025-12-29').getByText('Week of Dec 29, 2025')).toBeOnTheScreen();
      expect(week('2026-12-07').getByText('Week of Dec 7')).toBeOnTheScreen();
    });
  });

  describe('weeks with no workouts', () => {
    it('describes two empty weeks in a row as one line with their dates', async () => {
      await storeFinished([finished(local(11, 17)), finished(local(12, 7))]);

      await renderHistory();

      const gap = within(screen.getByTestId('history-gap-2026-11-23'));
      expect(gap.getByText('No workouts for 2 weeks')).toBeOnTheScreen();
      expect(gap.getByText('Nov 23 – Dec 6')).toBeOnTheScreen();
    });

    it('describes one empty week', async () => {
      await storeFinished([finished(local(11, 24)), finished(local(12, 7))]);

      await renderHistory();

      const gap = within(screen.getByTestId('history-gap-2026-11-30'));
      expect(gap.getByText('No workouts for 1 week')).toBeOnTheScreen();
      expect(gap.getByText('Nov 30 – Dec 6')).toBeOnTheScreen();
    });
  });

  describe('muscle group tiers for a week', () => {
    it("opens the week's drill-in, with tiers from the sets logged across its workouts", async () => {
      await storeFinished([finished(local(12, 7)), finished(local(12, 9))]);
      await renderHistory();
      expect(week('2026-12-07').getAllByTestId(/^tier-bar-/)).toHaveLength(12);

      await openDrillIn('Dec 7');

      const sheet = within(screen.getByTestId('muscle-group-drill-in'));
      expect(sheet.getByText('Week of Dec 7')).toBeOnTheScreen();
      expect(rowTexts('chest')).toEqual([
        'Chest',
        'Tier 4',
        '6 effective sets',
        '2 more effective sets to reach tier 5',
        'Bench Press · 6 sets/wk',
      ]);
      expect(rowTexts('triceps')).toEqual([
        'Triceps',
        'Tier 3',
        '4.5 effective sets · 0 direct + 6 indirect',
        '1.5 more effective sets to reach tier 4',
        'Bench Press · 6 sets/wk · indirect',
      ]);
    });

    it('counts sets logged, not sets planned, and a group nothing logged works says so', async () => {
      await storeFinished([
        finished(local(12, 8), [
          { exerciseId: 'squat', plannedSets: 4, sets: 1 },
          { exerciseId: 'pull-up', plannedSets: 3, sets: 0 },
        ]),
      ]);
      await renderHistory();

      await openDrillIn('Dec 7');

      expect(rowTexts('quads')).toContain('Squat · 1 sets/wk');
      expect(rowTexts('quads')).toContain('Tier 1');
      expect(rowTexts('lats')).toContain('Nothing you logged this week works this.');
    });

    it("shows each week's own sets in its drill-in", async () => {
      await storeFinished([
        finished(local(11, 17), [{ exerciseId: 'bench-press', sets: 3 }]),
        finished(local(12, 7), [{ exerciseId: 'squat', sets: 2 }]),
      ]);
      await renderHistory();

      await openDrillIn('Dec 7');
      expect(rowTexts('chest')).toContain('Nothing you logged this week works this.');
      await closeDrillIn();

      await openDrillIn('Nov 16');
      expect(within(screen.getByTestId('muscle-group-drill-in')).getByText('Week of Nov 16')).toBeOnTheScreen();
      expect(rowTexts('chest')).toContain('Bench Press · 3 sets/wk');
    });
  });
});
