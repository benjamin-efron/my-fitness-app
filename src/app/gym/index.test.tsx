import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';
import { router } from 'expo-router';
import { renderRouter } from 'expo-router/testing-library';
import { Text } from 'react-native';

import RootLayout from '@/app/_layout';
import { deleteEverything } from '@/data/database';
import { equipmentDescription } from '@/data/equipmentDescriptions';
import { getGym } from '@/data/gymStorage';
import { failStatements, holdNext, runSql } from '@/testing/database';
import { pressWithoutWaiting } from '@/testing/press';
import { address, goBack } from '@/testing/program';
import { saveData } from '@/testing/savedData';

import MyGymScreen from './index';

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
  await saveData({ gym: { equipment, updatedAt: '2026-12-01T00:00:00.000Z' } });
}

const saveButton = () => screen.getByRole('button', { name: 'Save my gym' });

/**
 * Opens My Gym with the real router, and waits for the saved gym to be read,
 * which is when the rows appear. With `from`, it opens on top of that screen.
 * Otherwise it's the only one. From Program, going back twice instead of once
 * would end at Home.
 */
async function renderGym(from?: '/' | '/program') {
  await renderRouter(
    {
      _layout: RootLayout,
      index: () => <Text>Home</Text>,
      'program/index': () => <Text>Program</Text>,
      'gym/index': MyGymScreen,
    },
    { initialUrl: from === undefined ? '/gym' : '/' }
  );
  if (from === '/program') {
    await open('/program');
  }
  if (from !== undefined) {
    await open('/gym');
  }
  await waitFor(() => expect(saveButton()).toBeOnTheScreen());
}

async function open(path: '/program' | '/gym') {
  await act(async () => router.push(path));
}

/** Waits for every save so far, and then for what the screen does after it. */
async function afterSaving() {
  await act(async () => void (await getGym()));
}

describe('MyGymScreen (/gym)', () => {
  afterEach(async () => {
    jest.restoreAllMocks();
    await deleteEverything();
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
    await storeGym(['dumbbell']);
    await runSql("UPDATE gym SET updated_at = x'00'");

    await renderGym();

    expect(tickedRows()).toEqual([]);
    expect(screen.getByText(NOT_SET_UP)).toBeOnTheScreen();
  });

  it('saves the ticked equipment and goes back', async () => {
    await renderGym('/program');

    await fireEvent.press(row('Machine'));
    await fireEvent.press(row('Dumbbell'));
    await fireEvent.press(saveButton());

    expect(await getGym()).toEqual({ equipment: ['dumbbell', 'machine'], updatedAt: expect.any(String) });
    expect(address()).toBe('/program');
  });

  it('saves a gym with no equipment when nothing is ticked, and goes back', async () => {
    await renderGym('/program');

    await fireEvent.press(saveButton());

    expect(await getGym()).toEqual({ equipment: [], updatedAt: expect.any(String) });
    expect(address()).toBe('/program');
  });

  it('goes home after saving when there is no screen to go back to', async () => {
    await renderGym();

    await fireEvent.press(row('Barbell'));
    await fireEvent.press(saveButton());

    expect(await getGym()).toEqual({ equipment: ['barbell'], updatedAt: expect.any(String) });
    expect(address()).toBe('/');
  });

  it('saves nothing when left without tapping Save my gym', async () => {
    await renderGym('/');

    await fireEvent.press(row('Dumbbell'));
    await goBack();

    expect(address()).toBe('/');
    expect(await getGym()).toBeNull();
  });

  it('saves and goes back once when Save is tapped twice before the screen redraws', async () => {
    await renderGym('/program');
    await fireEvent.press(row('Dumbbell'));
    const saving = holdNext('withTransactionAsync');

    await pressWithoutWaiting(saveButton(), 2);
    await act(async () => saving.reached);
    await act(async () => saving.release());
    await afterSaving();

    expect(saving.spy).toHaveBeenCalledTimes(1);
    expect(address()).toBe('/program');
    expect(await getGym()).toMatchObject({ equipment: ['dumbbell'] });
  });

  it('ignores a tap on Save after it has saved, while the screen is still closing', async () => {
    await renderGym('/program');
    const saving = holdNext('withTransactionAsync');
    const save = saveButton();

    await pressWithoutWaiting(save);
    await act(async () => saving.reached);
    // In one `act`, since once My Gym has closed a tap does nothing anyway.
    await act(async () => {
      saving.release();
      await getGym();
      save.props.onClick();
    });
    await afterSaving();

    expect(saving.spy).toHaveBeenCalledTimes(1);
    expect(address()).toBe('/program');
  });

  it('leaves the user where they went when they leave before the save finishes', async () => {
    await renderGym('/');
    await fireEvent.press(row('Dumbbell'));
    const saving = holdNext('withTransactionAsync');

    await pressWithoutWaiting(saveButton());
    await act(async () => saving.reached);
    await goBack();
    await open('/program');
    expect(address()).toBe('/program');
    await act(async () => saving.release());
    await afterSaving();

    expect(address()).toBe('/program');
    expect(await getGym()).toMatchObject({ equipment: ['dumbbell'] });
  });

  it('stays open when saving fails, and can be saved again', async () => {
    await renderGym('/program');
    await fireEvent.press(row('Dumbbell'));
    const failing = failStatements('INSERT INTO gym');

    await fireEvent.press(saveButton());
    expect(failing).toHaveBeenCalled();
    failing.mockRestore();

    expect(address()).toBe('/gym');
    expect(tickedRows()).toEqual(['Dumbbell']);
    expect(await getGym()).toBeNull();

    await fireEvent.press(saveButton());

    expect(address()).toBe('/program');
    expect(await getGym()).toMatchObject({ equipment: ['dumbbell'] });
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
      await fireEvent.press(saveButton());

      expect(await getGym()).toEqual({ equipment: ['dumbbell'], updatedAt: expect.any(String) });
    });
  });
});
