import AsyncStorage from '@react-native-async-storage/async-storage';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';

import { equipmentDescription } from '@/data/equipmentDescriptions';

import MyGymScreen from './index';

jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock')
);

const mockBack = jest.fn();
const mockReplace = jest.fn();
// Whether the screen has one under it to go back to, as when opened from home.
const mockCanGoBack = jest.fn(() => true);

jest.mock('expo-router', () => ({
  router: {
    back: () => mockBack(),
    replace: (...args: unknown[]) => mockReplace(...args),
    canGoBack: () => mockCanGoBack(),
  },
}));

// Out of alphabetical order, and with the two values that need no gear, so
// the row tests can only pass if the screen orders and leaves them out itself.
jest.mock('@/data/exercises', () => ({
  loadExercises: () => [
    { id: 'a', name: 'A', primaryMuscles: ['chest'], secondaryMuscles: [], equipment: ['smith_machine'] },
    { id: 'b', name: 'B', primaryMuscles: ['chest'], secondaryMuscles: [], equipment: ['bodyweight'] },
    { id: 'c', name: 'C', primaryMuscles: ['chest'], secondaryMuscles: [], equipment: ['dumbbell'] },
    { id: 'd', name: 'D', primaryMuscles: ['core'], secondaryMuscles: [], equipment: ['none'] },
    { id: 'e', name: 'E', primaryMuscles: ['lats'], secondaryMuscles: [], equipment: ['machine'] },
    { id: 'f', name: 'F', primaryMuscles: ['biceps'], secondaryMuscles: [], equipment: ['ez_bar'] },
    { id: 'g', name: 'G', primaryMuscles: ['quads'], secondaryMuscles: [], equipment: ['barbell'] },
    { id: 'h', name: 'H', primaryMuscles: ['quads'], secondaryMuscles: [], equipment: ['dumbbell'] },
  ],
}));

// Equipment ids that act as if they had no description, so a row without
// one can be tested while the real descriptions are used everywhere else.
const mockUndescribed = new Set<string>();

jest.mock('@/data/equipmentDescriptions', () => {
  const actual = jest.requireActual('@/data/equipmentDescriptions');
  return {
    equipmentDescription: (id: string) => (mockUndescribed.has(id) ? undefined : actual.equipmentDescription(id)),
  };
});

const ROWS = ['Barbell', 'Dumbbell', 'EZ bar', 'Machine', 'Smith machine'];
const NOT_SET_UP = 'Not set up yet, so exercise lists show every exercise.';

const row = (name: string) => screen.getByRole('checkbox', { name });

function tickedRows(): string[] {
  return screen.queryAllByRole('checkbox', { checked: true }).map((node) => node.props.accessibilityLabel as string);
}

async function storeGym(equipment: string[]) {
  await AsyncStorage.setItem('gym', JSON.stringify({ equipment, updatedAt: '2026-12-01T00:00:00.000Z' }));
}

async function storedGym(): Promise<unknown> {
  const raw = await AsyncStorage.getItem('gym');
  return raw === null ? null : JSON.parse(raw);
}

/** Renders the screen and waits for the saved gym to be read, which is when the rows appear. */
async function renderGym() {
  const view = await render(<MyGymScreen />);
  await waitFor(() => {
    expect(screen.getByRole('button', { name: 'Save my gym' })).toBeOnTheScreen();
  });
  return view;
}

describe('MyGymScreen (/gym)', () => {
  afterEach(async () => {
    await AsyncStorage.clear();
    mockBack.mockClear();
    mockReplace.mockClear();
    mockCanGoBack.mockReset();
    mockCanGoBack.mockReturnValue(true);
    mockUndescribed.clear();
  });

  it('shows a row for each kind of equipment alphabetically, leaving out and naming what needs no gear', async () => {
    await renderGym();

    expect(screen.getAllByRole('checkbox').map((node) => node.props.accessibilityLabel)).toEqual(ROWS);
    expect(screen.queryByRole('checkbox', { name: 'Bodyweight' })).not.toBeOnTheScreen();
    expect(screen.queryByRole('checkbox', { name: 'No equipment' })).not.toBeOnTheScreen();
    expect(screen.getByText('Always included: Bodyweight, No equipment')).toBeOnTheScreen();
  });

  it('starts with nothing ticked and says it is not set up when no gym is saved', async () => {
    await renderGym();

    expect(tickedRows()).toEqual([]);
    expect(screen.getByText(NOT_SET_UP)).toBeOnTheScreen();
  });

  it('ticks a row when tapped, and unticks it when tapped again', async () => {
    await renderGym();

    await fireEvent.press(row('Dumbbell'));
    expect(row('Dumbbell')).toBeChecked();
    expect(tickedRows()).toEqual(['Dumbbell']);

    await fireEvent.press(row('Dumbbell'));
    expect(row('Dumbbell')).not.toBeChecked();
  });

  it('ticks every row with Select all, then unticks every row with Clear all, each hiding once done', async () => {
    await renderGym();
    expect(screen.queryByRole('button', { name: 'Clear all' })).not.toBeOnTheScreen();

    await fireEvent.press(screen.getByRole('button', { name: 'Select all' }));

    expect(tickedRows()).toEqual(ROWS);
    expect(screen.queryByRole('button', { name: 'Select all' })).not.toBeOnTheScreen();

    await fireEvent.press(screen.getByRole('button', { name: 'Clear all' }));

    expect(tickedRows()).toEqual([]);
    expect(screen.queryByRole('button', { name: 'Clear all' })).not.toBeOnTheScreen();
  });

  it('ticks the saved equipment when a gym is saved, without the not set up line', async () => {
    await storeGym(['dumbbell', 'machine']);

    await renderGym();

    expect(tickedRows()).toEqual(['Dumbbell', 'Machine']);
    expect(screen.queryByText(NOT_SET_UP)).not.toBeOnTheScreen();
  });

  it('treats a broken save as not set up', async () => {
    await AsyncStorage.setItem('gym', '{"equipment":"dumbbell"}');

    await renderGym();

    expect(tickedRows()).toEqual([]);
    expect(screen.getByText(NOT_SET_UP)).toBeOnTheScreen();
  });

  it('saves the ticked equipment and goes back', async () => {
    await renderGym();

    await fireEvent.press(row('Machine'));
    await fireEvent.press(row('Dumbbell'));
    await fireEvent.press(screen.getByRole('button', { name: 'Save my gym' }));

    expect(await storedGym()).toEqual({ equipment: ['dumbbell', 'machine'], updatedAt: expect.any(String) });
    expect(mockBack).toHaveBeenCalledTimes(1);
    expect(mockReplace).not.toHaveBeenCalled();
  });

  it('saves a gym with no equipment when nothing is ticked, and goes back', async () => {
    await renderGym();

    await fireEvent.press(screen.getByRole('button', { name: 'Save my gym' }));

    expect(await storedGym()).toEqual({ equipment: [], updatedAt: expect.any(String) });
    expect(mockBack).toHaveBeenCalledTimes(1);
  });

  it('goes home after saving when there is no screen to go back to', async () => {
    mockCanGoBack.mockReturnValue(false);
    await renderGym();

    await fireEvent.press(row('Barbell'));
    await fireEvent.press(screen.getByRole('button', { name: 'Save my gym' }));

    expect(await storedGym()).toEqual({ equipment: ['barbell'], updatedAt: expect.any(String) });
    expect(mockReplace).toHaveBeenCalledWith('/');
    expect(mockBack).not.toHaveBeenCalled();
  });

  it('saves nothing when left without tapping Save my gym', async () => {
    const view = await renderGym();

    await fireEvent.press(row('Dumbbell'));
    await view.unmount();

    expect(await AsyncStorage.getItem('gym')).toBeNull();
  });

  describe('equipment descriptions', () => {
    const about = (name: string) => screen.getByRole('button', { name: `About ${name}` });
    const SMITH = equipmentDescription('smith_machine') as string;
    const BARBELL = equipmentDescription('barbell') as string;

    it('has the real descriptions to show', () => {
      expect(SMITH).toMatch(/\S/);
      expect(BARBELL).toMatch(/\S/);
      expect(SMITH).not.toEqual(BARBELL);
    });

    it('gives every row a closed ? button and shows no description at first', async () => {
      await renderGym();

      for (const name of ROWS) {
        expect(about(name)).toBeCollapsed();
      }
      expect(screen.queryByText(SMITH)).not.toBeOnTheScreen();
      expect(screen.queryByText(BARBELL)).not.toBeOnTheScreen();
    });

    it('shows a row\'s description when its ? is tapped, and hides it on a second tap, without ticking', async () => {
      await renderGym();

      await fireEvent.press(about('Smith machine'));

      expect(screen.getByText(SMITH)).toBeOnTheScreen();
      expect(about('Smith machine')).toBeExpanded();
      expect(screen.queryByText(BARBELL)).not.toBeOnTheScreen();
      expect(tickedRows()).toEqual([]);

      await fireEvent.press(about('Smith machine'));

      expect(screen.queryByText(SMITH)).not.toBeOnTheScreen();
      expect(about('Smith machine')).toBeCollapsed();
      expect(tickedRows()).toEqual([]);
    });

    it('shows a row\'s description on a long press of the row, and hides it on another, without ticking', async () => {
      await renderGym();

      await fireEvent(row('Barbell'), 'longPress');

      expect(screen.getByText(BARBELL)).toBeOnTheScreen();
      expect(about('Barbell')).toBeExpanded();
      expect(row('Barbell')).not.toBeChecked();

      await fireEvent(row('Barbell'), 'longPress');

      expect(screen.queryByText(BARBELL)).not.toBeOnTheScreen();
      expect(about('Barbell')).toBeCollapsed();
      expect(row('Barbell')).not.toBeChecked();
    });

    it('keeps each row\'s description open on its own, and leaves it open while ticking', async () => {
      await renderGym();

      await fireEvent.press(about('Smith machine'));
      await fireEvent.press(about('Barbell'));
      await fireEvent.press(row('Smith machine'));

      expect(screen.getByText(SMITH)).toBeOnTheScreen();
      expect(screen.getByText(BARBELL)).toBeOnTheScreen();
      expect(tickedRows()).toEqual(['Smith machine']);
    });

    it('shows no ? button, and nothing on a long press, for equipment without a description', async () => {
      mockUndescribed.add('ez_bar');
      await renderGym();

      expect(screen.queryByRole('button', { name: 'About EZ bar' })).not.toBeOnTheScreen();
      expect(about('Barbell')).toBeOnTheScreen();

      await fireEvent(row('EZ bar'), 'longPress');

      expect(screen.queryAllByRole('button', { expanded: true })).toEqual([]);
      expect(row('EZ bar')).not.toBeChecked();
    });

    it('saves only the ticks, not which descriptions were open', async () => {
      await renderGym();

      await fireEvent.press(about('Dumbbell'));
      await fireEvent.press(row('Dumbbell'));
      await fireEvent.press(screen.getByRole('button', { name: 'Save my gym' }));

      expect(await storedGym()).toEqual({ equipment: ['dumbbell'], updatedAt: expect.any(String) });
    });
  });
});
