import { AppState } from 'react-native';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';

import HistoryScreen from './index';
import { clearAllData } from '@/data/debugData';
import { seedSavedData } from '@/data/seed';
import type { FinishedWorkout, LoggedExercise } from '@/data/workout';
import { getFinishedWorkouts } from '@/data/workoutStorage';
import { openedDatabase, replaceWithOlderShape } from '@/testing/database';


// "Now" is Thursday, December 10, 2026, around midday local time, unless a
// test moves it, through the one place the screen reads the time from.
const THURSDAY = new Date(2026, 11, 10, 12);
let mockNow = THURSDAY;

jest.mock('@/data/clock', () => ({
  currentTime: () => mockNow,
}));

const mockPush = jest.fn();

// Captures the latest callback the screen registers via `useFocusEffect`,
// so a test can simulate coming back to the screen without remounting it,
// as in `workout/index.test.tsx`.
let mockRunFocusEffect: () => void = () => {};

jest.mock('expo-router', () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports -- inline require keeps this factory self-contained per Jest's module-mocking convention
  const ReactActual = require('react');
  // eslint-disable-next-line @typescript-eslint/no-require-imports -- as above
  const { Text } = require('react-native');
  return {
    Stack: { Screen: ({ options }: { options: { title: string } }) => ReactActual.createElement(Text, null, options.title) },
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

const NAMES: Record<string, string> = { 'bench-press': 'Bench Press', squat: 'Squat', 'pull-up': 'Pull-Up' };

/** A local time, so the tests pass in any time zone. */
function local(month: number, day: number, hour = 18, minute = 0, year = 2026): string {
  return new Date(year, month - 1, day, hour, minute).toISOString();
}

type Logged = { exerciseId: string; sets: number; plannedSets?: number };

function exercise({ exerciseId, sets, plannedSets = 3 }: Logged): LoggedExercise {
  return {
    exerciseId,
    name: NAMES[exerciseId] ?? exerciseId,
    plannedSets,
    plannedReps: 10,
    plannedWeight: 100,
    sets: Array.from({ length: sets }, () => ({ reps: 10, weight: 100 })),
  };
}

function finished(startedAt: string, logged: Logged[] = [{ exerciseId: 'bench-press', sets: 3 }]): FinishedWorkout {
  return { dayNumber: 1, startedAt, finishedAt: startedAt, exercises: logged.map(exercise) };
}

async function storeFinished(workouts: FinishedWorkout[]) {
  await seedSavedData({ workouts });
}

async function renderHistory() {
  await render(<HistoryScreen />);
  await waitFor(() => {
    expect(screen.getByText(/ this week$/)).toBeOnTheScreen();
  });
}

async function renderEmpty() {
  await render(<HistoryScreen />);
  await waitFor(() => {
    expect(screen.getByText('No workouts yet. Finished workouts show up here.')).toBeOnTheScreen();
  });
}

async function press(name: string) {
  await fireEvent.press(screen.getByRole('button', { name }));
}

/** Leaves the app and opens it again at a time. */
async function reopenAppAt(time: Date) {
  mockNow = time;
  await act(async () => {
    for (const [type, listener] of jest.mocked(AppState.addEventListener).mock.calls) {
      if (type === 'change') {
        listener('active');
      }
    }
  });
}

const SQUAT_ONLY: Logged[] = [{ exerciseId: 'squat', sets: 2 }];

describe('HistoryScreen (/history)', () => {
  beforeEach(() => {
    mockNow = THURSDAY;
    jest.spyOn(AppState, 'addEventListener').mockReturnValue({ remove: jest.fn() });
  });

  afterEach(async () => {
    await clearAllData();
    jest.clearAllMocks();
  });

  describe('no workouts yet', () => {
    it('says there are no workouts yet and offers Start workout, which pushes /workout', async () => {
      await renderEmpty();

      await press('Start workout');

      expect(mockPush).toHaveBeenCalledWith('/workout');
      expect(screen.queryByText('December 2026')).not.toBeOnTheScreen();
    });

    it('shows the same when no workout has a readable start', async () => {
      await storeFinished([finished('not a date')]);

      await renderEmpty();
    });

    it('shows the same when the workout table has an older shape', async () => {
      await replaceWithOlderShape('workout');

      await renderEmpty();
    });
  });

  it('changes no saved data while looking around', async () => {
    await storeFinished([finished(local(11, 17)), finished(local(12, 7)), finished(local(12, 9))]);
    const before = await getFinishedWorkouts();
    const db = await openedDatabase();
    const writes = [jest.spyOn(db, 'runAsync'), jest.spyOn(db, 'execAsync'), jest.spyOn(db, 'withTransactionAsync')];

    await renderHistory();
    await press('Monday, Dec 7: worked out');
    await press('Previous month');

    for (const write of writes) {
      expect(write).not.toHaveBeenCalled();
      write.mockRestore();
    }
    expect(await getFinishedWorkouts()).toEqual(before);
  });

  it('shows a workout finished since, when the screen comes back into view', async () => {
    await storeFinished([finished(local(12, 7))]);
    await renderHistory();
    expect(screen.getByText('1 workout this week')).toBeOnTheScreen();

    await storeFinished([finished(local(12, 7)), finished(local(12, 9), SQUAT_ONLY)]);
    await act(async () => {
      mockRunFocusEffect();
    });

    await waitFor(() => {
      expect(screen.getByText('2 workouts this week')).toBeOnTheScreen();
    });
    expect(screen.getByText('Wednesday, Dec 9')).toBeOnTheScreen();
    expect(screen.getByText('Squat')).toBeOnTheScreen();
  });

  it('starts over from this month when the screen comes back into view', async () => {
    await storeFinished([finished(local(11, 17)), finished(local(12, 7)), finished(local(12, 9), SQUAT_ONLY)]);
    await renderHistory();
    await press('Previous month');
    await press('Tuesday, Nov 17: worked out');

    await act(async () => {
      mockRunFocusEffect();
    });

    expect(await screen.findByText('December 2026')).toBeOnTheScreen();
    expect(screen.getByText('Wednesday, Dec 9')).toBeOnTheScreen();
  });

  describe('reopening the app on this screen', () => {
    it('moves on to the new week when the day has changed', async () => {
      await storeFinished([finished(local(12, 7)), finished(local(12, 9))]);
      await renderHistory();
      expect(screen.getByText('2 workouts this week')).toBeOnTheScreen();

      await reopenAppAt(new Date(2026, 11, 14, 8));

      expect(await screen.findByText('0 workouts this week')).toBeOnTheScreen();
      expect(screen.getByLabelText('Week of Dec 14: 0 workouts, 0 sets')).toBeOnTheScreen();
    });

    it("keeps the user's place on the same day", async () => {
      await storeFinished([finished(local(11, 17)), finished(local(11, 24)), finished(local(12, 9))]);
      await renderHistory();
      await press('Previous month');
      await press('Tuesday, Nov 17: worked out');

      await reopenAppAt(new Date(2026, 11, 10, 13));

      expect(screen.getByText('November 2026')).toBeOnTheScreen();
      expect(screen.getByText('Tuesday, Nov 17')).toBeOnTheScreen();
    });
  });

  describe('the calendar', () => {
    it('starts with this month, and marks the days worked out', async () => {
      await storeFinished([finished(local(12, 7)), finished(local(12, 9))]);

      await renderHistory();

      expect(screen.getByText('History')).toBeOnTheScreen();
      expect(screen.getByText('December 2026')).toBeOnTheScreen();
      expect(screen.getAllByRole('button', { name: /: worked out$/ })).toHaveLength(2);
      expect(screen.getByLabelText('Monday, Dec 7: worked out')).toBeOnTheScreen();
      expect(screen.getByLabelText('Tuesday, Dec 8: no workout')).toBeOnTheScreen();
      expect(screen.getByLabelText('Today, Thursday, Dec 10: no workout')).toBeOnTheScreen();
    });

    it("shows each week's workouts and sets, with 0 for a week off and nothing for a week to come", async () => {
      await storeFinished([finished(local(11, 24)), finished(local(12, 7)), finished(local(12, 9), SQUAT_ONLY)]);

      await renderHistory();

      expect(screen.getByLabelText('Week of Dec 7: 2 workouts, 5 sets')).toBeOnTheScreen();
      expect(screen.getByLabelText('Week of Nov 30: 0 workouts, 0 sets')).toBeOnTheScreen();
      expect(screen.queryByLabelText(/^Week of Dec 14/)).not.toBeOnTheScreen();
    });

    it('shows a week split between two months whole in both', async () => {
      await storeFinished([finished(local(11, 30)), finished(local(12, 2))]);
      await renderHistory();

      for (const month of ['December 2026', 'November 2026']) {
        expect(screen.getByText(month)).toBeOnTheScreen();
        expect(screen.getByLabelText('Week of Nov 30: 2 workouts, 6 sets')).toBeOnTheScreen();
        expect(screen.getByLabelText('Monday, Nov 30: worked out')).toBeOnTheScreen();
        expect(screen.getByLabelText('Wednesday, Dec 2: worked out')).toBeOnTheScreen();
        if (month === 'December 2026') {
          await press('Previous month');
        }
      }
    });

    it("goes back to the first workout's month and forward to this one, with this week's count always there", async () => {
      await storeFinished([finished(local(10, 6)), finished(local(12, 7)), finished(local(12, 9))]);
      await renderHistory();
      expect(screen.getByRole('button', { name: 'Next month' })).toBeDisabled();

      await press('Previous month');
      await press('Previous month');

      expect(screen.getByText('October 2026')).toBeOnTheScreen();
      expect(screen.getByText('2 workouts this week')).toBeOnTheScreen();
      expect(screen.getByRole('button', { name: 'Previous month' })).toBeDisabled();

      await press('Next month');
      expect(screen.getByText('November 2026')).toBeOnTheScreen();
    });

    it('still counts a week to come when it has a workout, from when the clock was ahead', async () => {
      await storeFinished([finished(local(12, 15))]);

      await renderHistory();

      expect(screen.getByLabelText('Week of Dec 14: 1 workout, 3 sets')).toBeOnTheScreen();
    });

    it('says 0 workouts this week before the first one', async () => {
      await storeFinished([finished(local(12, 2))]);

      await renderHistory();

      expect(screen.getByText('0 workouts this week')).toBeOnTheScreen();
    });
  });

  describe('looking back on a workout', () => {
    it('starts with the latest one, with its sets and what was skipped', async () => {
      await storeFinished([
        finished(local(12, 7), SQUAT_ONLY),
        finished(local(12, 9), [
          { exerciseId: 'bench-press', sets: 2 },
          { exerciseId: 'pull-up', sets: 0 },
        ]),
      ]);

      await renderHistory();

      expect(screen.getByText('Wednesday, Dec 9')).toBeOnTheScreen();
      expect(screen.getByText('Day 1 · 2 sets')).toBeOnTheScreen();
      expect(screen.getByText('Bench Press')).toBeOnTheScreen();
      expect(screen.getAllByText('10 × 100 lbs')).toHaveLength(2);
      expect(screen.getByText('Pull-Up')).toBeOnTheScreen();
      expect(screen.getByText('Skipped')).toBeOnTheScreen();
      expect(screen.queryByText('Squat')).not.toBeOnTheScreen();
    });

    it('shows the day that is tapped instead', async () => {
      await storeFinished([finished(local(12, 7), SQUAT_ONLY), finished(local(12, 9))]);
      await renderHistory();

      await press('Monday, Dec 7: worked out');

      expect(screen.getByRole('button', { name: 'Monday, Dec 7: worked out' })).toBeSelected();
      expect(screen.getByRole('button', { name: 'Wednesday, Dec 9: worked out' })).not.toBeSelected();
      expect(screen.getByText('Monday, Dec 7')).toBeOnTheScreen();
      expect(screen.getByText('Squat')).toBeOnTheScreen();
      expect(screen.queryByText('Bench Press')).not.toBeOnTheScreen();
    });

    it('stays on the month when a day from the one before is tapped', async () => {
      await storeFinished([finished(local(11, 30), SQUAT_ONLY), finished(local(12, 9))]);
      await renderHistory();

      await press('Monday, Nov 30: worked out');

      expect(screen.getByText('December 2026')).toBeOnTheScreen();
      expect(screen.getByText('Squat')).toBeOnTheScreen();
    });

    it('shows both workouts of one day, in the order they were done', async () => {
      await storeFinished([finished(local(12, 4, 19), SQUAT_ONLY), finished(local(12, 4, 7))]);

      await renderHistory();

      expect(screen.getAllByText(/^(Day 1 · . sets|Bench Press|Squat)$/).map((text) => text.props.children)).toEqual([
        'Day 1 · 3 sets',
        'Bench Press',
        'Day 1 · 2 sets',
        'Squat',
      ]);
    });

    it('shows the latest workout on opening, even when this month has none yet', async () => {
      // February 2027 starts on a Monday, so its calendar has no days from January.
      mockNow = new Date(2027, 1, 1, 0, 30);
      await storeFinished([finished(local(1, 31, 23, 30, 2027), SQUAT_ONLY)]);

      await renderHistory();

      expect(screen.getByText('February 2027')).toBeOnTheScreen();
      expect(screen.getByText('Sunday, Jan 31')).toBeOnTheScreen();
      expect(screen.getByText('Squat')).toBeOnTheScreen();
    });

    it("shows the month's latest workout after changing month, or says it has none", async () => {
      await storeFinished([finished(local(9, 15)), finished(local(11, 17), SQUAT_ONLY), finished(local(12, 7)), finished(local(12, 9))]);
      await renderHistory();
      await press('Monday, Dec 7: worked out');

      await press('Previous month');
      expect(screen.getByText('Tuesday, Nov 17')).toBeOnTheScreen();
      expect(screen.getByText('Squat')).toBeOnTheScreen();

      await press('Previous month');
      expect(screen.getByText('No workouts in October 2026.')).toBeOnTheScreen();
      expect(screen.queryByText('Squat')).not.toBeOnTheScreen();
    });
  });
});
