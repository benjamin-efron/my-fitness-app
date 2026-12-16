import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react-native';

import CalibrateList from './index';

jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock')
);

const mockPush = jest.fn();

// Captures the latest callback CalibrateList registers via
// `useFocusEffect`, so tests can simulate the screen regaining focus
// (e.g. `router.back()` from the calibration flow returning to an
// already-mounted list) without unmounting/remounting the component —
// jsdom has no real navigation focus/blur events to dispatch, so this
// mock reproduces the one piece of expo-router's real behavior this
// screen depends on: running the effect again on every focus, not
// just on mount.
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
      // Mirrors expo-router's real useFocusEffect: fires once for the
      // initial focus on mount. Deliberately ignores `effect`'s own
      // identity so it behaves like a real focus listener rather than
      // a plain useEffect keyed on deps — subsequent focus events
      // (asserted via `mockRunFocusEffect` above) don't depend on the
      // callback identity changing, since focus events aren't a
      // dependency-array concept in real navigation.
      ReactActual.useEffect(() => {
        effect();
      }, []);
    },
  };
});

jest.mock('@/data/exercises', () => ({
  loadExercises: () => [
    {
      id: 'low-count',
      name: 'Low Count Exercise',
      primaryMuscles: ['chest'],
      secondaryMuscles: [],
      equipment: ['bodyweight'],
    },
    {
      id: 'high-count',
      name: 'High Count Exercise',
      primaryMuscles: ['chest', 'triceps'],
      secondaryMuscles: ['shoulders', 'biceps'],
      equipment: ['barbell'],
    },
    {
      id: 'calibrated-exercise',
      name: 'Calibrated Count Exercise',
      primaryMuscles: ['back'],
      secondaryMuscles: ['biceps'],
      equipment: ['dumbbell'],
    },
    // Fixtures for the muscle-group filter/target-sort tests below.
    // 'glutes' appears as a primary muscle on one and a secondary
    // muscle on the other, giving each filter tier exactly one match;
    // 'non-target' has neither, to prove the filter excludes it.
    {
      id: 'target-primary',
      name: 'Target Primary Exercise',
      primaryMuscles: ['glutes'],
      secondaryMuscles: [],
      equipment: ['kettlebell'],
    },
    {
      id: 'target-secondary',
      name: 'Target Secondary Exercise',
      primaryMuscles: ['hamstrings'],
      secondaryMuscles: ['glutes'],
      equipment: ['cable'],
    },
    {
      id: 'non-target',
      name: 'Non Target Exercise',
      primaryMuscles: ['forearms'],
      secondaryMuscles: [],
      equipment: ['machine'],
    },
  ],
}));

const mockIsCalibrated = jest.fn((id: string) => Promise.resolve(id === 'calibrated-exercise'));

jest.mock('@/data/calibrationStorage', () => ({
  isCalibrated: (id: string) => mockIsCalibrated(id),
}));

/**
 * Renders the list and waits for the async calibration-status effect
 * to settle (it always resolves the seeded 'calibrated-exercise' to
 * calibrated) before returning, so every test observes the same
 * settled state instead of racing it — and so React state updates
 * from that effect never land outside of `act` after a test ends.
 */
async function renderSettledList() {
  await render(<CalibrateList />);

  await waitFor(() => {
    expect(
      within(screen.getByTestId('exercise-card-calibrated-exercise')).getByText('Calibrated')
    ).toBeOnTheScreen();
  });
}

/** Saves a gym holding `equipment`, as the My Gym screen would. */
async function storeGym(equipment: string[]) {
  await AsyncStorage.setItem('gym', JSON.stringify({ equipment, updatedAt: '2026-12-11T00:00:00.000Z' }));
}

/**
 * Renders the list with a gym saved and waits until the gym has been read,
 * which happens in the same update as the calibration status, so every test
 * sees the settled list.
 */
async function renderSettledListWithGym() {
  await render(<CalibrateList />);

  await waitFor(() => {
    expect(screen.getByLabelText('My gym only')).toBeOnTheScreen();
  });
}

const ALL_NAMES = [
  'Low Count Exercise',
  'High Count Exercise',
  'Calibrated Count Exercise',
  'Target Primary Exercise',
  'Target Secondary Exercise',
  'Non Target Exercise',
];

function listedNames(): string[] {
  return ALL_NAMES.filter((name) => screen.queryByText(name) !== null);
}

describe('CalibrateList', () => {
  afterEach(async () => {
    mockPush.mockClear();
    mockIsCalibrated.mockImplementation((id: string) => Promise.resolve(id === 'calibrated-exercise'));
    await AsyncStorage.clear();
  });

  it('renders a card for every exercise, showing its equipment', async () => {
    await renderSettledList();

    expect(screen.getByText('Low Count Exercise')).toBeOnTheScreen();
    expect(screen.getByText('High Count Exercise')).toBeOnTheScreen();
    expect(screen.getByText('Calibrated Count Exercise')).toBeOnTheScreen();
    // Scoped to each card, rather than a bare screen-wide getByText, because
    // the equipment filter chips added in task 10 render the same equipment
    // strings as standalone text elsewhere on screen.
    expect(within(screen.getByTestId('exercise-card-low-count')).getByText('Bodyweight')).toBeOnTheScreen();
    expect(within(screen.getByTestId('exercise-card-high-count')).getByText('Barbell')).toBeOnTheScreen();
    expect(within(screen.getByTestId('exercise-card-calibrated-exercise')).getByText('Dumbbell')).toBeOnTheScreen();
  });

  it('lists every exercise when one saved calibration is damaged, marking only the readable one', async () => {
    const storage = jest.requireActual('@/data/calibrationStorage');
    mockIsCalibrated.mockImplementation((id: string) => storage.isCalibrated(id));
    await AsyncStorage.setItem('calibration:low-count', '{not json');
    await AsyncStorage.setItem(
      'calibration:calibrated-exercise',
      JSON.stringify({
        exerciseId: 'calibrated-exercise',
        repsCompleted: 8,
        weightUsed: 50,
        time: { kind: 'precise', seconds: 40 },
        effort: 3,
        notes: '',
        calibratedAt: '2026-12-01T00:00:00.000Z',
      })
    );

    await renderSettledList();

    expect(screen.getByText('Low Count Exercise')).toBeOnTheScreen();
    expect(screen.getByText('High Count Exercise')).toBeOnTheScreen();
    expect(within(screen.getByTestId('exercise-card-low-count')).queryByText('Calibrated')).not.toBeOnTheScreen();
  });

  it('sorts exercises by total muscle count (primary + secondary), most first', async () => {
    await renderSettledList();

    const names = screen.getAllByText(/Count Exercise$/).map((node) => node.props.children);

    // high-count: 4 muscles, calibrated-exercise: 2, low-count: 1
    expect(names).toEqual(['High Count Exercise', 'Calibrated Count Exercise', 'Low Count Exercise']);
  });

  it('shows a calibrated indicator only for a pre-seeded calibrated exercise', async () => {
    await renderSettledList();

    expect(within(screen.getByTestId('exercise-card-low-count')).queryByText('Calibrated')).not.toBeOnTheScreen();
    expect(within(screen.getByTestId('exercise-card-high-count')).queryByText('Calibrated')).not.toBeOnTheScreen();
  });

  it('navigates to the calibration route for the tapped exercise id', async () => {
    await renderSettledList();

    await fireEvent.press(screen.getByTestId('exercise-card-high-count'));

    expect(mockPush).toHaveBeenCalledWith('/calibrate/high-count');
  });

  it('narrows the list to exercises whose name case-insensitively matches the typed search text', async () => {
    await renderSettledList();

    await fireEvent.changeText(screen.getByPlaceholderText('Search exercises'), 'HIGH');

    expect(screen.getByText('High Count Exercise')).toBeOnTheScreen();
    expect(screen.queryByText('Low Count Exercise')).not.toBeOnTheScreen();
    expect(screen.queryByText('Calibrated Count Exercise')).not.toBeOnTheScreen();
  });

  it('restores the full list when the search input is cleared', async () => {
    await renderSettledList();

    const searchInput = screen.getByPlaceholderText('Search exercises');
    await fireEvent.changeText(searchInput, 'high');
    await fireEvent.changeText(searchInput, '');

    expect(screen.getByText('Low Count Exercise')).toBeOnTheScreen();
    expect(screen.getByText('High Count Exercise')).toBeOnTheScreen();
    expect(screen.getByText('Calibrated Count Exercise')).toBeOnTheScreen();
  });

  it('hides calibrated exercises when the hide-calibrated toggle is enabled', async () => {
    await renderSettledList();

    await fireEvent(screen.getByLabelText('Hide calibrated'), 'valueChange', true);

    expect(screen.queryByText('Calibrated Count Exercise')).not.toBeOnTheScreen();
    expect(screen.getByText('Low Count Exercise')).toBeOnTheScreen();
    expect(screen.getByText('High Count Exercise')).toBeOnTheScreen();
  });

  it('restores calibrated exercises when the hide-calibrated toggle is disabled again', async () => {
    await renderSettledList();

    const toggle = screen.getByLabelText('Hide calibrated');
    await fireEvent(toggle, 'valueChange', true);
    await fireEvent(toggle, 'valueChange', false);

    expect(screen.getByText('Calibrated Count Exercise')).toBeOnTheScreen();
  });

  it('reflects a newly-completed calibration on the already-mounted list without remounting', async () => {
    await renderSettledList();

    // Not calibrated at initial mount — matches the seeded mock.
    expect(within(screen.getByTestId('exercise-card-low-count')).queryByText('Calibrated')).not.toBeOnTheScreen();

    // Simulate the calibration flow (a separate pushed screen) saving
    // a result for 'low-count' while this list stays mounted
    // underneath it, then simulate `router.back()` returning focus to
    // this same instance — the exact scenario from the bug report.
    mockIsCalibrated.mockImplementation(
      (id: string) => Promise.resolve(id === 'calibrated-exercise' || id === 'low-count')
    );
    await act(async () => {
      mockRunFocusEffect();
    });

    await waitFor(() => {
      expect(within(screen.getByTestId('exercise-card-low-count')).getByText('Calibrated')).toBeOnTheScreen();
    });

    await fireEvent(screen.getByLabelText('Hide calibrated'), 'valueChange', true);

    expect(screen.queryByText('Low Count Exercise')).not.toBeOnTheScreen();
  });

  describe('muscle group filter', () => {
    it('narrows the list to exercises where the selected group appears in either muscle list', async () => {
      await renderSettledList();

      await fireEvent.press(screen.getByRole('button', { name: 'Muscles' }));
      await fireEvent.press(screen.getByLabelText('Filter by Glutes'));

      expect(screen.getByText('Target Primary Exercise')).toBeOnTheScreen();
      expect(screen.getByText('Target Secondary Exercise')).toBeOnTheScreen();
      expect(screen.queryByText('Non Target Exercise')).not.toBeOnTheScreen();
      expect(screen.queryByText('Low Count Exercise')).not.toBeOnTheScreen();
      expect(screen.queryByText('High Count Exercise')).not.toBeOnTheScreen();
      expect(screen.queryByText('Calibrated Count Exercise')).not.toBeOnTheScreen();
    });

    it('with a single group selected, renders a primary-match exercise above a secondary-match one', async () => {
      await renderSettledList();

      await fireEvent.press(screen.getByRole('button', { name: 'Muscles' }));
      await fireEvent.press(screen.getByLabelText('Filter by Glutes'));

      const names = screen
        .getAllByText(/^Target (Primary|Secondary) Exercise$/)
        .map((node) => node.props.children);

      expect(names).toEqual(['Target Primary Exercise', 'Target Secondary Exercise']);
    });

    it('flipping the tier-order toggle reverses primary/secondary-match order', async () => {
      await renderSettledList();

      await fireEvent.press(screen.getByRole('button', { name: 'Muscles' }));
      await fireEvent.press(screen.getByLabelText('Filter by Glutes'));
      await fireEvent(screen.getByLabelText('Secondary matches first'), 'valueChange', true);

      const names = screen
        .getAllByText(/^Target (Primary|Secondary) Exercise$/)
        .map((node) => node.props.children);

      expect(names).toEqual(['Target Secondary Exercise', 'Target Primary Exercise']);
    });

    it('selecting a second group reverts to the default count-based sort', async () => {
      await renderSettledList();

      await fireEvent.press(screen.getByRole('button', { name: 'Muscles' }));
      await fireEvent.press(screen.getByLabelText('Filter by Glutes'));
      await fireEvent.press(screen.getByLabelText('Filter by Hamstrings'));

      // target-secondary has 2 muscles total (hamstrings + glutes),
      // target-primary has 1 (glutes only) — count-desc order puts
      // target-secondary first, the opposite of the single-target
      // tier order asserted above (primary-match tier first).
      const names = screen
        .getAllByText(/^Target (Primary|Secondary) Exercise$/)
        .map((node) => node.props.children);

      expect(names).toEqual(['Target Secondary Exercise', 'Target Primary Exercise']);
    });

    it('lists the excluded exercises again after the muscle filter is cleared', async () => {
      await renderSettledList();

      await fireEvent.press(screen.getByRole('button', { name: 'Muscles' }));
      await fireEvent.press(screen.getByLabelText('Filter by Glutes'));
      expect(screen.queryByText('Non Target Exercise')).not.toBeOnTheScreen();

      await fireEvent.press(screen.getByRole('button', { name: 'Clear muscles filter' }));

      expect(screen.getByText('Non Target Exercise')).toBeOnTheScreen();
      expect(screen.getByText('Low Count Exercise')).toBeOnTheScreen();
    });
  });

  describe('equipment filter', () => {
    it('narrows the list to exercises whose equipment includes the selected type', async () => {
      await renderSettledList();

      await fireEvent.press(screen.getByRole('button', { name: 'Equipment' }));
      await fireEvent.press(screen.getByLabelText('Filter by equipment: Kettlebell'));

      expect(screen.getByText('Target Primary Exercise')).toBeOnTheScreen();
      expect(screen.queryByText('Target Secondary Exercise')).not.toBeOnTheScreen();
      expect(screen.queryByText('Non Target Exercise')).not.toBeOnTheScreen();
      expect(screen.queryByText('Low Count Exercise')).not.toBeOnTheScreen();
      expect(screen.queryByText('High Count Exercise')).not.toBeOnTheScreen();
      expect(screen.queryByText('Calibrated Count Exercise')).not.toBeOnTheScreen();
    });

    it('combines with the muscle-group filter to narrow to the intersection', async () => {
      await renderSettledList();

      // Both 'target-primary' (kettlebell) and 'target-secondary'
      // (cable) match the 'glutes' muscle group filter alone; adding
      // the 'kettlebell' equipment filter should narrow that down to
      // their intersection — target-primary only.
      await fireEvent.press(screen.getByRole('button', { name: 'Muscles' }));
      await fireEvent.press(screen.getByLabelText('Filter by Glutes'));
      await fireEvent.press(screen.getByRole('button', { name: 'Equipment' }));
      await fireEvent.press(screen.getByLabelText('Filter by equipment: Kettlebell'));

      expect(screen.getByText('Target Primary Exercise')).toBeOnTheScreen();
      expect(screen.queryByText('Target Secondary Exercise')).not.toBeOnTheScreen();
    });
  });

  describe('calibration coverage', () => {
    it('summarizes which muscle groups the calibrated exercises cover, and keeps up when one is calibrated', async () => {
      await renderSettledList();

      // Only 'calibrated-exercise' is calibrated, and it works no tracked group directly.
      const summary = screen.getByRole('button', { name: 'Show muscle group coverage' });
      expect(within(summary).getByText('0 of 12 muscle groups covered')).toBeOnTheScreen();

      // Calibrating 'high-count' (chest and triceps, with shoulders and biceps
      // indirectly) and 'target-primary' (glutes) covers three groups.
      mockIsCalibrated.mockImplementation((id: string) =>
        Promise.resolve(['calibrated-exercise', 'high-count', 'target-primary'].includes(id))
      );
      await act(async () => {
        mockRunFocusEffect();
      });

      await waitFor(() => {
        expect(
          within(screen.getByRole('button', { name: 'Show muscle group coverage' })).getByText(
            '3 of 12 muscle groups covered'
          )
        ).toBeOnTheScreen();
      });
      expect(
        screen.getByText('Missing: Calves, Core, Forearms, Hamstrings, Lats, Quads, Upper back, Biceps, Shoulders')
      ).toBeOnTheScreen();

      await fireEvent.press(screen.getByRole('button', { name: 'Show muscle group coverage' }));

      expect(within(screen.getByTestId('coverage-row-chest')).getByText('High Count Exercise')).toBeOnTheScreen();
      expect(
        within(screen.getByTestId('coverage-row-biceps')).getByText('High Count Exercise · indirect')
      ).toBeOnTheScreen();
      expect(
        within(screen.getByTestId('coverage-row-calves')).getByText('No calibrated exercise works this yet.')
      ).toBeOnTheScreen();
    });

    it('filters the list to exactly the group whose show exercises button is tapped in the sheet, closing the sheet', async () => {
      await renderSettledList();

      // Start with another group selected, to show the sheet replaces it rather than adding to it.
      await fireEvent.press(screen.getByRole('button', { name: 'Muscles' }));
      await fireEvent.press(screen.getByLabelText('Filter by Glutes'));
      await fireEvent.press(screen.getByRole('button', { name: 'Done' }));
      expect(screen.getByText('Target Primary Exercise')).toBeOnTheScreen();

      await fireEvent.press(screen.getByRole('button', { name: 'Show muscle group coverage' }));
      await fireEvent.press(screen.getByRole('button', { name: 'Show Forearms exercises' }));

      expect(screen.queryAllByTestId(/^coverage-row-/)).toHaveLength(0);
      expect(screen.getByText('Non Target Exercise')).toBeOnTheScreen();
      expect(screen.queryByText('Target Primary Exercise')).not.toBeOnTheScreen();
      expect(screen.queryByText('Target Secondary Exercise')).not.toBeOnTheScreen();
      expect(screen.queryByText('Low Count Exercise')).not.toBeOnTheScreen();
      expect(within(screen.getByRole('button', { name: 'Muscles' })).getByText('Forearms')).toBeOnTheScreen();
    });

    it('clears the search and puts primary matches first when showing a group from the sheet', async () => {
      await renderSettledList();

      await fireEvent.press(screen.getByRole('button', { name: 'Muscles' }));
      await fireEvent.press(screen.getByLabelText('Filter by Glutes'));
      await fireEvent.press(screen.getByRole('button', { name: 'Done' }));
      await fireEvent(screen.getByLabelText('Secondary matches first'), 'valueChange', true);
      // A leftover search that matches nothing in the group.
      await fireEvent.changeText(screen.getByPlaceholderText('Search exercises'), 'zzz');
      expect(screen.queryByText('Target Primary Exercise')).not.toBeOnTheScreen();

      await fireEvent.press(screen.getByRole('button', { name: 'Show muscle group coverage' }));
      await fireEvent.press(screen.getByRole('button', { name: 'Show Glutes exercises' }));

      expect(screen.getByPlaceholderText('Search exercises').props.value).toBe('');
      expect(screen.getByLabelText('Secondary matches first').props.value).toBe(false);
      const names = screen
        .getAllByText(/^Target (Primary|Secondary) Exercise$/)
        .map((node) => node.props.children);
      expect(names).toEqual(['Target Primary Exercise', 'Target Secondary Exercise']);
    });
  });

  describe('my gym', () => {
    it('shows no "My gym only" switch and narrows nothing while no gym is saved', async () => {
      await renderSettledList();

      expect(screen.queryByLabelText('My gym only')).not.toBeOnTheScreen();
      expect(listedNames()).toEqual(ALL_NAMES);
    });

    it('with a gym saved, starts with "My gym only" on and lists only what the gym can do, plus what needs no gear', async () => {
      await storeGym(['kettlebell', 'cable']);

      await renderSettledListWithGym();

      expect(screen.getByLabelText('My gym only').props.value).toBe(true);
      // Kettlebell, cable and bodyweight are in; barbell, dumbbell and machine are out.
      expect(listedNames()).toEqual(['Low Count Exercise', 'Target Primary Exercise', 'Target Secondary Exercise']);
    });

    it('lists every exercise again when "My gym only" is turned off', async () => {
      await storeGym(['kettlebell', 'cable']);
      await renderSettledListWithGym();

      await fireEvent(screen.getByLabelText('My gym only'), 'valueChange', false);

      expect(listedNames()).toEqual(ALL_NAMES);
    });

    it('narrows the equipment filter within the gym, and turning the gym off adds the rest back', async () => {
      await storeGym(['kettlebell', 'cable']);
      await renderSettledListWithGym();

      await fireEvent.press(screen.getByRole('button', { name: 'Equipment' }));
      await fireEvent.press(screen.getByLabelText('Filter by equipment: Kettlebell'));
      await fireEvent.press(screen.getByLabelText('Filter by equipment: Barbell'));

      expect(listedNames()).toEqual(['Target Primary Exercise']);

      await fireEvent(screen.getByLabelText('My gym only'), 'valueChange', false);

      expect(listedNames()).toEqual(['High Count Exercise', 'Target Primary Exercise']);
    });

    it('reads the gym again when the list comes back into view', async () => {
      await renderSettledList();
      expect(screen.queryByLabelText('My gym only')).not.toBeOnTheScreen();

      // A gym saved on the My Gym screen while this list stayed mounted underneath.
      await storeGym(['kettlebell', 'cable']);
      await act(async () => {
        mockRunFocusEffect();
      });

      await waitFor(() => {
        expect(screen.getByLabelText('My gym only')).toBeOnTheScreen();
      });
      expect(screen.getByLabelText('My gym only').props.value).toBe(true);
      expect(screen.queryByText('High Count Exercise')).not.toBeOnTheScreen();
    });

    it("still counts a calibrated exercise the gym can't do in the coverage summary", async () => {
      mockIsCalibrated.mockImplementation((id: string) => Promise.resolve(id === 'high-count'));
      await storeGym(['kettlebell']);

      await renderSettledListWithGym();

      expect(screen.queryByText('High Count Exercise')).not.toBeOnTheScreen();
      expect(
        within(screen.getByRole('button', { name: 'Show muscle group coverage' })).getByText(
          '2 of 12 muscle groups covered'
        )
      ).toBeOnTheScreen();
    });

    it('leaves "My gym only" as it was when showing a group from the coverage sheet', async () => {
      await storeGym(['kettlebell', 'cable']);
      await renderSettledListWithGym();
      await fireEvent(screen.getByLabelText('My gym only'), 'valueChange', false);

      await fireEvent.press(screen.getByRole('button', { name: 'Show muscle group coverage' }));
      await fireEvent.press(screen.getByRole('button', { name: 'Show Forearms exercises' }));

      expect(screen.getByLabelText('My gym only').props.value).toBe(false);
      // A machine exercise, which the gym lacks.
      expect(screen.getByText('Non Target Exercise')).toBeOnTheScreen();
    });
  });
});
