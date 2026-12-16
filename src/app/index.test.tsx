import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { AppState } from 'react-native';
import type { AppStateStatus } from 'react-native';

import Index from './index';
import type { Program } from '@/data/programStorage';

jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock')
);

jest.mock('@/data/exercises', () => ({
  loadExercises: () => [
    { id: 'bench-press', name: 'Bench Press', primaryMuscles: ['chest'], secondaryMuscles: [], equipment: ['barbell'] },
    { id: 'squat', name: 'Squat', primaryMuscles: ['quads'], secondaryMuscles: [], equipment: ['barbell'] },
  ],
}));

/** Thursday, December 10, 2026, local time. */
jest.mock('@/data/clock', () => ({ currentTime: () => new Date(2026, 11, 10, 12) }));

const mockPush = jest.fn();

// The latest callback the screen registers with `useFocusEffect`, so a test
// can come back to home without remounting it.
let mockRunFocusEffect: () => void = () => {};

/**
 * `Link` is mocked the same way `router.push` is mocked in
 * `calibrate/index.test.tsx` and `useLocalSearchParams` in
 * `calibrate/[id].test.tsx` — the real `expo-router` navigator needs a
 * root layout/route table to resolve `href`s, which is unrelated to
 * what this screen owns. The stub renders `href` as a pressable text
 * node so the test can assert on what a user actually perceives
 * (a link they can tap) without standing up real navigation.
 */
jest.mock('expo-router', () => {
  const { Text } = jest.requireActual('react-native');
  // eslint-disable-next-line @typescript-eslint/no-require-imports -- inline require keeps this factory self-contained per Jest's module-mocking convention
  const ReactActual = require('react');
  return {
    router: { push: (href: string) => mockPush(href) },
    useFocusEffect: (effect: () => void | (() => void)) => {
      mockRunFocusEffect = () => {
        effect();
      };
      ReactActual.useEffect(() => {
        effect();
      }, []);
    },
    Link: ({ href, children }: { href: string; children: React.ReactNode }) => (
      <Text accessibilityRole="link" onPress={() => mockPush(href)}>
        {children}
      </Text>
    ),
  };
});

const program: Program = {
  exercises: [
    { exerciseId: 'bench-press', weeklySets: 3, reps: 10, weight: 135, restSeconds: 90 },
    { exerciseId: 'squat', weeklySets: 3, reps: 5, weight: 225, restSeconds: 120 },
  ],
  days: [
    { exercises: [{ exerciseId: 'bench-press', sets: 3 }] },
    { exercises: [{ exerciseId: 'squat', sets: 3 }, { exerciseId: 'bench-press', sets: 1 }] },
  ],
  warmupExerciseIds: [],
  updatedAt: '2026-01-01T00:00:00.000Z',
};

/** A finished workout of `dayNumber`, started at noon local time on December `date`, 2026. */
function finishedOn(date: number, dayNumber: number) {
  const startedAt = new Date(2026, 11, date, 12).toISOString();
  const squat = { exerciseId: 'squat', name: 'Squat', plannedSets: 3, plannedReps: 5, plannedWeight: 225, sets: [{ reps: 5, weight: 225 }] };
  return { dayNumber, startedAt, finishedAt: startedAt, exercises: [squat] };
}

describe('Index', () => {
  afterEach(async () => {
    mockPush.mockClear();
    await AsyncStorage.clear();
  });

  describe("what's next", () => {
    it('says which day is next, with its exercises, and opens the workout tracker', async () => {
      await AsyncStorage.setItem('program', JSON.stringify(program));
      await AsyncStorage.setItem('workouts', JSON.stringify([finishedOn(7, 1)]));
      await render(<Index />);

      expect(await screen.findByText('Day 2 is next')).toBeOnTheScreen();
      expect(screen.getByText('Squat · 3 sets')).toBeOnTheScreen();
      expect(screen.getByText('Bench Press · 1 set')).toBeOnTheScreen();
      expect(screen.getByText('4 sets')).toBeOnTheScreen();

      await fireEvent.press(screen.getByRole('button', { name: /Day 2 is next/ }));
      expect(mockPush).toHaveBeenCalledWith('/workout');
    });

    it('says a workout is in progress', async () => {
      await AsyncStorage.setItem('program', JSON.stringify(program));
      const exercise = { exerciseId: 'squat', name: 'Squat', plannedSets: 3, plannedReps: 5, plannedWeight: 225, sets: [], cards: [] };
      await AsyncStorage.setItem('currentWorkout', JSON.stringify({ dayNumber: 2, startedAt: '2026-12-10T10:00:00.000Z', exercises: [exercise] }));
      await render(<Index />);

      expect(await screen.findByText('Day 2 in progress')).toBeOnTheScreen();
      await fireEvent.press(screen.getByRole('button', { name: /Day 2 in progress/ }));
      expect(mockPush).toHaveBeenCalledWith('/workout');
    });

    it("says when this week's days are done", async () => {
      await AsyncStorage.setItem('program', JSON.stringify(program));
      await AsyncStorage.setItem('workouts', JSON.stringify([finishedOn(7, 1), finishedOn(9, 2)]));
      await render(<Index />);

      expect(await screen.findByText("This week's days are done")).toBeOnTheScreen();
    });

    it('leads to the Program Builder when there is no program', async () => {
      await render(<Index />);

      expect(await screen.findByText('No program yet')).toBeOnTheScreen();
      await fireEvent.press(screen.getByRole('button', { name: /No program yet/ }));
      expect(mockPush).toHaveBeenCalledWith('/program');
    });

    it("leads to the Day Plan when the program isn't split into days", async () => {
      await AsyncStorage.setItem('program', JSON.stringify({ ...program, days: [] }));
      await render(<Index />);

      expect(await screen.findByText("Your program isn't split into days yet")).toBeOnTheScreen();
      await fireEvent.press(screen.getByRole('button', { name: /split into days/ }));
      expect(mockPush).toHaveBeenCalledWith('/program/days');
    });

    it('shows the light week in use', async () => {
      await AsyncStorage.setItem('program', JSON.stringify(program));
      await AsyncStorage.setItem(
        'week',
        JSON.stringify({
          weekStart: '2026-12-07',
          kind: 'light',
          days: [{ exercises: [{ exerciseId: 'squat', sets: 2 }] }],
          sessions: 1,
          updatedAt: new Date(2026, 11, 8, 12).toISOString(),
        })
      );
      await render(<Index />);

      expect(await screen.findByText('Day 1 is next')).toBeOnTheScreen();
      expect(screen.getByText('Light week: 1 session')).toBeOnTheScreen();
      expect(screen.getByText('Squat · 2 sets')).toBeOnTheScreen();
    });

    it('is read again when home comes back into view', async () => {
      await AsyncStorage.setItem('program', JSON.stringify(program));
      await render(<Index />);
      expect(await screen.findByText('Day 1 is next')).toBeOnTheScreen();

      await AsyncStorage.setItem('workouts', JSON.stringify([finishedOn(10, 1)]));
      await act(async () => {
        mockRunFocusEffect();
      });

      expect(await screen.findByText('Day 2 is next')).toBeOnTheScreen();
    });

    it('is read again when the app comes back to the foreground', async () => {
      const listeners: ((state: AppStateStatus) => void)[] = [];
      const spy = jest.spyOn(AppState, 'addEventListener').mockImplementation((_, listener) => {
        listeners.push(listener);
        return { remove: () => {} };
      });
      await AsyncStorage.setItem('program', JSON.stringify(program));
      await render(<Index />);
      expect(await screen.findByText('Day 1 is next')).toBeOnTheScreen();

      await AsyncStorage.setItem('workouts', JSON.stringify([finishedOn(10, 1)]));
      await act(async () => {
        listeners.forEach((listener) => listener('active'));
      });

      expect(await screen.findByText('Day 2 is next')).toBeOnTheScreen();
      spy.mockRestore();
    });

    it('still shows the links when saved data is damaged', async () => {
      await AsyncStorage.setItem('program', '{not json');
      await AsyncStorage.setItem('workouts', '{not json');
      await render(<Index />);

      expect(await screen.findByText('No program yet')).toBeOnTheScreen();
      expect(screen.getByText('Start workout')).toBeOnTheScreen();
    });
  });

  it('shows Start workout as the first link', async () => {
    await render(<Index />);

    const links = screen.getAllByRole('link');
    expect(links[0]).toHaveTextContent('Start workout');
  });

  it('navigates to /workout when Start workout is pressed', async () => {
    await render(<Index />);

    await fireEvent.press(screen.getByText('Start workout'));

    expect(mockPush).toHaveBeenCalledWith('/workout');
  });

  it('lists History right below Start workout, then This week, above calibration, the program builder and My Gym, with Debug tools last', async () => {
    await render(<Index />);

    expect(screen.getAllByRole('link').map((link) => link.props.children)).toEqual([
      'Start workout',
      'History',
      'This week',
      'Start Exercise Calibration',
      'Program Builder',
      'My Gym',
      'Debug tools',
    ]);
  });

  it('navigates to /debug when Debug tools is pressed', async () => {
    await render(<Index />);

    await fireEvent.press(screen.getByText('Debug tools'));

    expect(mockPush).toHaveBeenCalledWith('/debug');
  });

  it('navigates to /gym when My Gym is pressed', async () => {
    await render(<Index />);

    await fireEvent.press(screen.getByText('My Gym'));

    expect(mockPush).toHaveBeenCalledWith('/gym');
  });

  it('navigates to /week when This week is pressed', async () => {
    await render(<Index />);

    await fireEvent.press(screen.getByText('This week'));

    expect(mockPush).toHaveBeenCalledWith('/week');
  });

  it('navigates to /history when History is pressed', async () => {
    await render(<Index />);

    await fireEvent.press(screen.getByText('History'));

    expect(mockPush).toHaveBeenCalledWith('/history');
  });

  it('renders a link to the exercise calibration list', async () => {
    await render(<Index />);

    expect(screen.getByText('Start Exercise Calibration')).toBeOnTheScreen();
  });

  it('renders a link to the program builder', async () => {
    await render(<Index />);

    expect(screen.getByText('Program Builder')).toBeOnTheScreen();
  });

  it('navigates to /calibrate when the calibration link is pressed', async () => {
    await render(<Index />);

    await fireEvent.press(screen.getByText('Start Exercise Calibration'));

    expect(mockPush).toHaveBeenCalledWith('/calibrate');
  });

  it('navigates to /program when the program builder link is pressed', async () => {
    await render(<Index />);

    await fireEvent.press(screen.getByText('Program Builder'));

    expect(mockPush).toHaveBeenCalledWith('/program');
  });
});
