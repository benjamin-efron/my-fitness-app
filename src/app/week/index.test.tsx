import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react-native';

import WeekScreen from './index';
import type { Program, ProgramDay, ProgramExerciseTarget } from '@/data/programStorage';
import type { FinishedWorkout } from '@/data/workout';

jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock')
);

// "Now" is Thursday, December 10, 2026, around midday local time, in the week
// that starts on Monday, December 7.
jest.mock('@/data/clock', () => ({
  currentTime: () => new Date(2026, 11, 10, 12),
}));

const MONDAY = '2026-12-07';

const mockPush = jest.fn();
const mockBack = jest.fn();
const mockReplace = jest.fn();
const mockCanGoBack = jest.fn(() => true);

// Captures the latest callback the screen registers via `useFocusEffect`, so
// a test can simulate coming back to the screen, as in `workout/index.test.tsx`.
let mockRunFocusEffect: () => void = () => {};

jest.mock('expo-router', () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports -- inline require keeps this factory self-contained per Jest's module-mocking convention
  const ReactActual = require('react');
  // eslint-disable-next-line @typescript-eslint/no-require-imports -- as above
  const { Text } = require('react-native');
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
    // Shows the header title the screen sets, so a test can read it.
    Stack: {
      Screen: ({ options }: { options?: { title?: string } }) => <Text testID="header-title">{options?.title}</Text>,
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

function target(exerciseId: string, weeklySets: number): ProgramExerciseTarget {
  return { exerciseId, weeklySets, reps: 10, weight: 100, restSeconds: 90 };
}

function day(...entries: [string, number][]): ProgramDay {
  return { exercises: entries.map(([exerciseId, sets]) => ({ exerciseId, sets })) };
}

/** Bench Press 7, Squat 5, Pull-Up 3. Day 1 Bench 4 and Squat 3, Day 2 Pull-Up 3, Day 3 Bench 3 and Squat 2. */
const TARGETS = [target('bench-press', 7), target('squat', 5), target('pull-up', 3)];
const DAYS = [day(['bench-press', 4], ['squat', 3]), day(['pull-up', 3]), day(['bench-press', 3], ['squat', 2])];

function program(days: ProgramDay[] = DAYS, exercises: ProgramExerciseTarget[] = TARGETS): Program {
  return { exercises, days, warmupExerciseIds: [], updatedAt: '2026-01-01T00:00:00.000Z' };
}

async function storeProgram(value: Program) {
  await AsyncStorage.setItem('program', JSON.stringify(value));
}

async function storedJson(key: string): Promise<unknown> {
  const raw = await AsyncStorage.getItem(key);
  return raw === null ? null : JSON.parse(raw);
}

/** A finished workout started at a local time, with `sets` sets of each exercise. */
function finished(startedAt: Date, logged: [string, number][]): FinishedWorkout {
  return {
    dayNumber: 1,
    startedAt: startedAt.toISOString(),
    finishedAt: startedAt.toISOString(),
    exercises: logged.map(([exerciseId, sets]) => ({
      exerciseId,
      name: exerciseId,
      plannedSets: sets,
      plannedReps: 10,
      plannedWeight: 100,
      sets: Array.from({ length: sets }, () => ({ reps: 10, weight: 100 })),
    })),
  };
}

async function storeFinished(workouts: FinishedWorkout[]) {
  await AsyncStorage.setItem('workouts', JSON.stringify(workouts));
}

async function storeWeek(week: unknown) {
  await AsyncStorage.setItem('week', JSON.stringify(week));
}

async function renderChoices() {
  await render(<WeekScreen />);
  await waitFor(() => {
    expect(screen.getByRole('button', { name: 'Light week' })).toBeOnTheScreen();
  });
}

async function choose(name: 'Light week' | 'Big week') {
  await fireEvent.press(screen.getByRole('button', { name }));
}

const dayCard = (number: number) => within(screen.getByTestId(`week-day-${number}`));

async function tick(name: string) {
  await fireEvent.press(screen.getByRole('checkbox', { name }));
}

describe('WeekScreen (/week)', () => {
  beforeEach(() => {
    mockCanGoBack.mockReturnValue(true);
  });

  afterEach(async () => {
    await AsyncStorage.clear();
    jest.clearAllMocks();
  });

  describe('states', () => {
    it('is titled This week', async () => {
      await storeProgram(program());
      await renderChoices();

      expect(screen.getByTestId('header-title')).toHaveTextContent('This week');
    });

    it('offers Program Builder when no program is stored', async () => {
      await render(<WeekScreen />);

      await waitFor(() => {
        expect(screen.getByText('No program yet — build one to plan this week.')).toBeOnTheScreen();
      });
      await fireEvent.press(screen.getByRole('button', { name: 'Program Builder' }));

      expect(mockPush).toHaveBeenCalledWith('/program');
    });

    it('treats a stored program that is not valid JSON as no program instead of crashing', async () => {
      await AsyncStorage.setItem('program', '{not json');

      await render(<WeekScreen />);

      await waitFor(() => {
        expect(screen.getByText('No program yet — build one to plan this week.')).toBeOnTheScreen();
      });
    });

    it('asks to split an unsplit program into days, and Plan days opens the Day Plan', async () => {
      await storeProgram(program([]));

      await render(<WeekScreen />);

      await waitFor(() => {
        expect(
          screen.getByText("Your program isn't split into days yet. Split it into days to plan this week.")
        ).toBeOnTheScreen();
      });
      await fireEvent.press(screen.getByRole('button', { name: 'Plan days' }));

      expect(mockPush).toHaveBeenCalledWith('/program/days');
    });

    it('shows the choices when coming back after splitting the program into days', async () => {
      await storeProgram(program([]));
      await render(<WeekScreen />);
      await waitFor(() => {
        expect(screen.getByRole('button', { name: 'Plan days' })).toBeOnTheScreen();
      });

      await storeProgram(program());
      await act(async () => {
        mockRunFocusEffect();
      });

      await waitFor(() => {
        expect(screen.getByRole('button', { name: 'Light week' })).toBeOnTheScreen();
      });
    });

    it('starts with both choices and neither selected, and nothing to save', async () => {
      await storeProgram(program());
      await renderChoices();

      expect(
        screen.getByText('Change this week only. Your program stays as it is, and next week goes back to it.')
      ).toBeOnTheScreen();
      expect(screen.getByRole('button', { name: 'Light week' })).not.toBeSelected();
      expect(screen.getByRole('button', { name: 'Big week' })).not.toBeSelected();
      expect(screen.getByText('Fewer sessions, every muscle group kept at its tier.')).toBeOnTheScreen();
      expect(screen.getByText('Extra sets to push muscle groups up a tier.')).toBeOnTheScreen();
      expect(screen.queryByRole('button', { name: 'Use this light week' })).not.toBeOnTheScreen();
      expect(screen.queryByRole('button', { name: 'Use this big week' })).not.toBeOnTheScreen();
      expect(screen.queryByRole('button', { name: 'Back to my usual plan' })).not.toBeOnTheScreen();
    });
  });

  describe('light week', () => {
    it('previews the trimmed sets in one fewer session than the training days', async () => {
      await storeProgram(program());
      await renderChoices();

      await choose('Light week');

      expect(screen.getByRole('button', { name: 'Light week' })).toBeSelected();
      expect(screen.getByText('Keeps every muscle group at its planned tier with the fewest sets.')).toBeOnTheScreen();
      expect(screen.getByTestId('light-sessions')).toHaveTextContent('2');
      expect(screen.getByText('12 sets in 2 sessions, down from 15.')).toBeOnTheScreen();
      expect(screen.getByTestId('week-day-total-1')).toHaveTextContent('7 sets');
      expect(dayCard(1).getByText('Day 1')).toBeOnTheScreen();
      expect(dayCard(1).getByText('Bench Press · 3 sets')).toBeOnTheScreen();
      expect(dayCard(1).getByText('Squat · 2 sets')).toBeOnTheScreen();
      expect(dayCard(1).getByText('Pull-Up · 2 sets')).toBeOnTheScreen();
      expect(screen.getByTestId('week-day-total-2')).toHaveTextContent('5 sets');
      expect(dayCard(2).getByText('Bench Press · 3 sets')).toBeOnTheScreen();
      expect(dayCard(2).getByText('Squat · 2 sets')).toBeOnTheScreen();
      expect(screen.queryByTestId('week-day-3')).not.toBeOnTheScreen();
      expect(screen.queryByText(/logged since Monday/)).not.toBeOnTheScreen();
      expect(screen.getByRole('button', { name: 'Use this light week' })).toBeOnTheScreen();
    });

    it('allows from 1 session up to one fewer than the training days', async () => {
      await storeProgram(program());
      await renderChoices();
      await choose('Light week');

      expect(screen.getByRole('button', { name: 'More sessions' })).toBeDisabled();
      await fireEvent.press(screen.getByRole('button', { name: 'Fewer sessions' }));

      expect(screen.getByTestId('light-sessions')).toHaveTextContent('1');
      expect(screen.getByRole('button', { name: 'Fewer sessions' })).toBeDisabled();
      expect(screen.getByText('12 sets in 1 session, down from 15.')).toBeOnTheScreen();
      expect(dayCard(1).getByText('Bench Press · 6 sets')).toBeOnTheScreen();
      expect(dayCard(1).getByText('Squat · 4 sets')).toBeOnTheScreen();
      expect(dayCard(1).getByText('Pull-Up · 2 sets')).toBeOnTheScreen();
      expect(screen.queryByTestId('week-day-2')).not.toBeOnTheScreen();

      await fireEvent.press(screen.getByRole('button', { name: 'More sessions' }));
      expect(screen.getByTestId('light-sessions')).toHaveTextContent('2');
    });

    it('offers one session and still trims for a program with one training day', async () => {
      await storeProgram(program([day(['bench-press', 7], ['squat', 5], ['pull-up', 3]), day()]));
      await renderChoices();
      await choose('Light week');

      expect(screen.getByTestId('light-sessions')).toHaveTextContent('1');
      expect(screen.getByRole('button', { name: 'Fewer sessions' })).toBeDisabled();
      expect(screen.getByRole('button', { name: 'More sessions' })).toBeDisabled();
      expect(screen.getByText('12 sets in 1 session, down from 15.')).toBeOnTheScreen();
    });

    it('trims from the sets on the days when the weekly targets ask for more', async () => {
      // Bench Press 10 and Pull-Up 6 as targets, but the days place 7 and 3.
      await storeProgram(program(DAYS, [target('bench-press', 10), target('squat', 5), target('pull-up', 6)]));
      await renderChoices();

      await choose('Light week');

      expect(screen.getByText('12 sets in 2 sessions, down from 15.')).toBeOnTheScreen();
      expect(dayCard(1).getByText('Bench Press · 3 sets')).toBeOnTheScreen();
      expect(dayCard(1).getByText('Pull-Up · 2 sets')).toBeOnTheScreen();
    });

    it('offers no more sessions than what is left can fill, and saves the sessions it shows', async () => {
      // Bench Press and Squat are done, so only Pull-Up, on one program day, is left.
      await storeProgram(program());
      await storeFinished([finished(new Date(2026, 11, 8, 18), [['bench-press', 7], ['squat', 5]])]);
      await renderChoices();

      await choose('Light week');

      expect(screen.getByTestId('light-sessions')).toHaveTextContent('1');
      expect(screen.getByRole('button', { name: 'More sessions' })).toBeDisabled();
      expect(screen.getByRole('button', { name: 'Fewer sessions' })).toBeDisabled();
      expect(screen.getByText('2 sets in 1 session, down from 3.')).toBeOnTheScreen();
      expect(dayCard(1).getByText('Pull-Up · 2 sets')).toBeOnTheScreen();

      await fireEvent.press(screen.getByRole('button', { name: 'Use this light week' }));

      await waitFor(() => {
        expect(mockBack).toHaveBeenCalled();
      });
      expect(await storedJson('week')).toMatchObject({ kind: 'light', sessions: 1, days: [day(['pull-up', 2])] });
    });

    it('counts the sets logged this week, and says so', async () => {
      await storeProgram(program());
      await storeFinished([finished(new Date(2026, 11, 7, 18), [['bench-press', 3]])]);
      await renderChoices();

      await choose('Light week');

      expect(screen.getByText('Counts the 3 sets logged since Monday.')).toBeOnTheScreen();
      expect(screen.getByText('9 sets in 2 sessions, down from 12.')).toBeOnTheScreen();
    });

    it('leaves out sets logged last week', async () => {
      await storeProgram(program());
      await storeFinished([finished(new Date(2026, 11, 6, 23, 30), [['bench-press', 3]])]);
      await renderChoices();

      await choose('Light week');

      expect(screen.queryByText(/logged since Monday/)).not.toBeOnTheScreen();
      expect(screen.getByText('12 sets in 2 sessions, down from 15.')).toBeOnTheScreen();
    });

    it('says when no set can go without dropping a tier', async () => {
      const bottomDays = [day(['bench-press', 3], ['squat', 2]), day(['pull-up', 2]), day(['bench-press', 3], ['squat', 2])];
      await storeProgram(program(bottomDays, [target('bench-press', 6), target('squat', 4), target('pull-up', 2)]));
      await renderChoices();

      await choose('Light week');

      expect(screen.getByText('12 sets in 2 sessions. No set can go without dropping a tier.')).toBeOnTheScreen();
    });

    it('says when nothing is left this week, and offers nothing to save', async () => {
      await storeProgram(program());
      await storeFinished([finished(new Date(2026, 11, 8, 18), [['bench-press', 7], ['squat', 5], ['pull-up', 3]])]);
      await renderChoices();

      await choose('Light week');

      expect(
        screen.getByText("Nothing left this week: what you've logged already keeps every muscle group at its planned tier.")
      ).toBeOnTheScreen();
      expect(screen.queryByTestId('week-day-1')).not.toBeOnTheScreen();
      expect(screen.queryByRole('button', { name: 'Use this light week' })).not.toBeOnTheScreen();
    });

    it("opens the light week's muscle group drill-in from the tier bars", async () => {
      await storeProgram(program());
      await renderChoices();
      await choose('Light week');

      await fireEvent.press(screen.getByRole('button', { name: 'Show muscle groups for the light week' }));

      expect(within(screen.getByTestId('muscle-group-drill-in')).getByText('Light week')).toBeOnTheScreen();
      expect(within(screen.getByTestId('drill-in-row-chest')).getByText('Bench Press · 6 sets/wk')).toBeOnTheScreen();
      expect(within(screen.getByTestId('drill-in-row-calves')).getByText('Nothing this week works this.')).toBeOnTheScreen();
    });

    it('saves the light week for this week without touching the program, then goes back', async () => {
      await storeProgram(program());
      const programBefore = await AsyncStorage.getItem('program');
      await renderChoices();
      await choose('Light week');

      await fireEvent.press(screen.getByRole('button', { name: 'Use this light week' }));

      await waitFor(() => {
        expect(mockBack).toHaveBeenCalled();
      });
      expect(await storedJson('week')).toEqual({
        weekStart: MONDAY,
        kind: 'light',
        days: [day(['bench-press', 3], ['squat', 2], ['pull-up', 2]), day(['bench-press', 3], ['squat', 2])],
        sessions: 2,
        updatedAt: expect.any(String),
      });
      expect(await AsyncStorage.getItem('program')).toBe(programBefore);
    });

    it('goes home after saving when there is nothing to go back to', async () => {
      mockCanGoBack.mockReturnValue(false);
      await storeProgram(program());
      await renderChoices();
      await choose('Light week');

      await fireEvent.press(screen.getByRole('button', { name: 'Use this light week' }));

      await waitFor(() => {
        expect(mockReplace).toHaveBeenCalledWith('/');
      });
      expect(mockBack).not.toHaveBeenCalled();
    });
  });

  describe('big week', () => {
    it('lists every muscle group, and says which can be pushed', async () => {
      await storeProgram(program());
      await renderChoices();

      await choose('Big week');

      expect(screen.getByRole('button', { name: 'Big week' })).toBeSelected();
      expect(
        screen.getByText('Tick the muscle groups to push up a tier. Extra sets go on days that already have the exercise.')
      ).toBeOnTheScreen();
      expect(screen.getAllByRole('checkbox').map((node) => node.props.accessibilityLabel)).toEqual([
        'Chest',
        'Upper back',
        'Lats',
        'Shoulders',
        'Glutes',
        'Quads',
        'Hamstrings',
        'Biceps',
        'Triceps',
        'Core',
        'Calves',
        'Forearms',
      ]);
      expect(within(screen.getByTestId('push-row-chest')).getByText('Tier 3 now')).toBeOnTheScreen();
      expect(within(screen.getByTestId('push-row-lats')).getByText('Tier 1 now')).toBeOnTheScreen();
      expect(screen.getByText('Tick a muscle group to see the extra sets.')).toBeOnTheScreen();
      expect(screen.queryByRole('button', { name: 'Use this big week' })).not.toBeOnTheScreen();
    });

    it("can't tick a group no program exercise works directly, even one worked indirectly", async () => {
      await storeProgram(program());
      await renderChoices();
      await choose('Big week');

      for (const group of ['calves', 'glutes']) {
        expect(
          within(screen.getByTestId(`push-row-${group}`)).getByText('No exercise in your program works this directly.')
        ).toBeOnTheScreen();
      }
      expect(screen.getByRole('checkbox', { name: 'Calves' })).toBeDisabled();
      await tick('Calves');
      await tick('Glutes');

      expect(screen.queryAllByRole('checkbox', { checked: true })).toHaveLength(0);
    });

    it("can't tick a group already at the top tier", async () => {
      await storeProgram(program([day(['squat', 12]), day(['bench-press', 6])], [target('squat', 12), target('bench-press', 6)]));
      await renderChoices();
      await choose('Big week');

      expect(within(screen.getByTestId('push-row-quads')).getByText('Already at the top tier.')).toBeOnTheScreen();
      await tick('Quads');

      expect(screen.getByRole('checkbox', { name: 'Quads' })).not.toBeChecked();
    });

    it('shows a group with no tier yet, and the tier it reaches once ticked', async () => {
      await storeProgram(program([day(['bench-press', 1])], [target('bench-press', 1)]));
      await renderChoices();
      await choose('Big week');

      expect(within(screen.getByTestId('push-row-chest')).getByText('No tier yet')).toBeOnTheScreen();
      await tick('Chest');

      expect(within(screen.getByTestId('push-row-chest')).getByText('No tier yet → tier 1')).toBeOnTheScreen();
      expect(screen.getByText('1 extra set this week.')).toBeOnTheScreen();
    });

    it('measures tiers from the sets on the days, not the weekly targets', async () => {
      // Bench Press 10 as a target would put chest at tier 4; the days' 7 sets put it at tier 3.
      await storeProgram(program(DAYS, [target('bench-press', 10), target('squat', 5), target('pull-up', 6)]));
      await renderChoices();
      await choose('Big week');

      expect(within(screen.getByTestId('push-row-chest')).getByText('Tier 3 now')).toBeOnTheScreen();
      expect(within(screen.getByTestId('push-row-lats')).getByText('Tier 1 now')).toBeOnTheScreen();
      await tick('Chest');

      expect(within(screen.getByTestId('push-row-chest')).getByText('Tier 3 → 4')).toBeOnTheScreen();
      expect(screen.getByText('1 extra set this week.')).toBeOnTheScreen();
      expect(dayCard(3).getByText('Bench Press · 4 sets · +1')).toBeOnTheScreen();
    });

    it('ticks a group, showing the tier it reaches, and unticks it again', async () => {
      await storeProgram(program());
      await renderChoices();
      await choose('Big week');

      await tick('Chest');

      expect(screen.getByRole('checkbox', { name: 'Chest' })).toBeChecked();
      expect(within(screen.getByTestId('push-row-chest')).getByText('Tier 3 → 4')).toBeOnTheScreen();

      await tick('Chest');

      expect(screen.getByRole('checkbox', { name: 'Chest' })).not.toBeChecked();
      expect(within(screen.getByTestId('push-row-chest')).getByText('Tier 3 now')).toBeOnTheScreen();
    });

    it('previews the extra sets on the days that already have the exercise', async () => {
      await storeProgram(program());
      await renderChoices();
      await choose('Big week');

      await tick('Chest');
      await tick('Lats');

      expect(screen.getByText('2 extra sets this week.')).toBeOnTheScreen();
      expect(dayCard(1).getByText('Bench Press · 4 sets')).toBeOnTheScreen();
      expect(dayCard(1).getByText('Squat · 3 sets')).toBeOnTheScreen();
      expect(dayCard(2).getByText('Pull-Up · 4 sets · +1')).toBeOnTheScreen();
      expect(screen.getByTestId('week-day-total-3')).toHaveTextContent('6 sets');
      expect(dayCard(3).getByText('Bench Press · 4 sets · +1')).toBeOnTheScreen();
      expect(dayCard(3).getByText('Squat · 2 sets')).toBeOnTheScreen();
      expect(screen.queryByTestId('week-day-4')).not.toBeOnTheScreen();
      // The extra sets show as the proposal overlay on the bars they lift.
      expect(screen.getByTestId('tier-proposed-chest')).toBeOnTheScreen();
      expect(screen.getByRole('button', { name: 'Use this big week' })).toBeOnTheScreen();
    });

    it('keeps an empty program day empty and adds no day', async () => {
      await storeProgram(program([day(['bench-press', 4], ['squat', 3]), day(), day(['bench-press', 3], ['pull-up', 3])]));
      await renderChoices();
      await choose('Big week');

      await tick('Chest');

      expect(dayCard(2).getByText('Nothing on this day.')).toBeOnTheScreen();
      expect(screen.queryByTestId('week-day-4')).not.toBeOnTheScreen();
    });

    it("opens the big week's muscle group drill-in, with the extra sets counted", async () => {
      await storeProgram(program());
      await renderChoices();
      await choose('Big week');
      await tick('Chest');

      await fireEvent.press(screen.getByRole('button', { name: 'Show muscle groups for the big week' }));

      expect(within(screen.getByTestId('muscle-group-drill-in')).getByText('Big week')).toBeOnTheScreen();
      expect(within(screen.getByTestId('drill-in-row-chest')).getByText('Bench Press · 8 sets/wk')).toBeOnTheScreen();
    });

    it('saves the big week with its groups in muscle group order, without touching the program', async () => {
      await storeProgram(program());
      const programBefore = await AsyncStorage.getItem('program');
      await renderChoices();
      await choose('Big week');
      await tick('Lats');
      await tick('Chest');

      await fireEvent.press(screen.getByRole('button', { name: 'Use this big week' }));

      await waitFor(() => {
        expect(mockBack).toHaveBeenCalled();
      });
      expect(await storedJson('week')).toEqual({
        weekStart: MONDAY,
        kind: 'big',
        days: [day(['bench-press', 4], ['squat', 3]), day(['pull-up', 4]), day(['bench-press', 4], ['squat', 2])],
        pushedGroups: ['chest', 'lats'],
        updatedAt: expect.any(String),
      });
      expect(await AsyncStorage.getItem('program')).toBe(programBefore);
    });
  });

  describe('a saved week', () => {
    it('opens on a saved big week, with its groups ticked', async () => {
      await storeProgram(program());
      await storeWeek({
        weekStart: MONDAY,
        kind: 'big',
        days: [day(['bench-press', 4], ['squat', 3]), day(['pull-up', 3]), day(['bench-press', 4], ['squat', 2])],
        pushedGroups: ['chest'],
        updatedAt: '2026-12-08T10:00:00.000Z',
      });

      await renderChoices();

      expect(screen.getByText('Using a big week for Chest.')).toBeOnTheScreen();
      expect(screen.getByRole('button', { name: 'Big week' })).toBeSelected();
      expect(screen.getByRole('checkbox', { name: 'Chest' })).toBeChecked();
      expect(screen.getByRole('button', { name: 'Back to my usual plan' })).toBeOnTheScreen();
    });

    it('opens on a saved light week, with its sessions', async () => {
      await storeProgram(program());
      await storeWeek({
        weekStart: MONDAY,
        kind: 'light',
        days: [day(['bench-press', 6], ['squat', 4], ['pull-up', 2])],
        sessions: 1,
        updatedAt: '2026-12-08T10:00:00.000Z',
      });

      await renderChoices();

      expect(screen.getByText('Using a light week, 1 session.')).toBeOnTheScreen();
      expect(screen.getByRole('button', { name: 'Light week' })).toBeSelected();
      expect(screen.getByTestId('light-sessions')).toHaveTextContent('1');
    });

    it('Back to my usual plan clears the saved week and leaves the program as it was', async () => {
      await storeProgram(program());
      const programBefore = await AsyncStorage.getItem('program');
      await storeWeek({
        weekStart: MONDAY,
        kind: 'light',
        days: [day(['bench-press', 6], ['squat', 4], ['pull-up', 2])],
        sessions: 1,
        updatedAt: '2026-12-08T10:00:00.000Z',
      });
      await renderChoices();

      await fireEvent.press(screen.getByRole('button', { name: 'Back to my usual plan' }));

      await waitFor(() => {
        expect(screen.queryByText('Using a light week, 1 session.')).not.toBeOnTheScreen();
      });
      expect(await AsyncStorage.getItem('week')).toBeNull();
      expect(await AsyncStorage.getItem('program')).toBe(programBefore);
      expect(screen.getByRole('button', { name: 'Light week' })).not.toBeSelected();
      expect(screen.getByRole('button', { name: 'Big week' })).not.toBeSelected();
      expect(screen.queryByRole('button', { name: 'Back to my usual plan' })).not.toBeOnTheScreen();
    });

    it('ignores a week saved last week', async () => {
      await storeProgram(program());
      await storeWeek({
        weekStart: '2026-11-30',
        kind: 'big',
        days: DAYS,
        pushedGroups: ['chest'],
        updatedAt: '2026-12-03T10:00:00.000Z',
      });

      await renderChoices();

      expect(screen.queryByText(/Using a/)).not.toBeOnTheScreen();
      expect(screen.getByRole('button', { name: 'Big week' })).not.toBeSelected();
      expect(screen.queryByRole('button', { name: 'Back to my usual plan' })).not.toBeOnTheScreen();
    });
  });
});
