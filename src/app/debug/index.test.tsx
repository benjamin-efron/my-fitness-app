import AsyncStorage from '@react-native-async-storage/async-storage';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react-native';

import DebugScreen from './index';

jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock')
);

const ROW_LABELS = ['Unfinished workout', 'Workout history', 'This week', 'Calibration', 'Program', 'My Gym'];

const calibration = (exerciseId: string) => ({
  exerciseId,
  repsCompleted: 10,
  weightUsed: 100,
  time: { kind: 'precise', seconds: 40 },
  effort: 3,
  notes: '',
  calibratedAt: '2026-12-01T00:00:00.000Z',
});

const program = {
  exercises: [{ exerciseId: 'bench', weeklySets: 6, reps: 10, weight: 135, restSeconds: 90 }],
  days: [],
  warmupExerciseIds: [],
  updatedAt: '2026-12-01T00:00:00.000Z',
};

async function storeCalibrationsAndProgram() {
  await AsyncStorage.multiSet([
    ['calibration:bench', JSON.stringify(calibration('bench'))],
    ['calibration:row', JSON.stringify(calibration('row'))],
    ['program', JSON.stringify(program)],
  ]);
}

const row = (label: string) => screen.getByTestId(`debug-row-${label}`);
const clearButton = (label: string) => screen.getByRole('button', { name: `Clear ${label}` });

/** Renders the screen and waits for what's saved to be read. */
async function renderDebug() {
  await render(<DebugScreen />);
  await waitFor(() => {
    expect(within(row('Calibration')).queryByText('Checking…')).toBeNull();
  });
}

afterEach(async () => {
  jest.restoreAllMocks();
  await AsyncStorage.clear();
});

describe('DebugScreen', () => {
  it('shows a row for each kind of saved data, each reading Nothing saved with its Clear disabled on a fresh install', async () => {
    await renderDebug();

    for (const label of ROW_LABELS) {
      expect(within(row(label)).getByText(label)).toBeOnTheScreen();
      expect(within(row(label)).getByText('Nothing saved')).toBeOnTheScreen();
      expect(clearButton(label)).toBeDisabled();
    }
  });

  it('shows what is saved, and enables Clear only for kinds that have something', async () => {
    await storeCalibrationsAndProgram();

    await renderDebug();

    expect(within(row('Calibration')).getByText('2 exercises calibrated')).toBeOnTheScreen();
    expect(within(row('Program')).getByText('1 exercise')).toBeOnTheScreen();
    expect(clearButton('Calibration')).toBeEnabled();
    expect(clearButton('Program')).toBeEnabled();
    expect(clearButton('My Gym')).toBeDisabled();
  });

  it('asks before clearing, and changes nothing saved until the clear is confirmed', async () => {
    await storeCalibrationsAndProgram();
    await renderDebug();

    await fireEvent.press(clearButton('Calibration'));

    expect(within(row('Calibration')).getByText("Clear every calibration? This can't be undone.")).toBeOnTheScreen();
    expect(await AsyncStorage.getItem('calibration:bench')).not.toBeNull();
  });

  it('clears only that kind once confirmed, and says so', async () => {
    await storeCalibrationsAndProgram();
    await renderDebug();

    await fireEvent.press(clearButton('Calibration'));
    await fireEvent.press(screen.getByRole('button', { name: 'Yes, clear' }));

    await waitFor(() => {
      expect(within(row('Calibration')).getByText('Nothing saved')).toBeOnTheScreen();
    });
    expect(screen.getByText('Cleared every calibration.')).toBeOnTheScreen();
    expect(await AsyncStorage.getItem('calibration:bench')).toBeNull();
    expect(await AsyncStorage.getItem('calibration:row')).toBeNull();
    expect(await AsyncStorage.getItem('program')).not.toBeNull();
    expect(within(row('Program')).getByText('1 exercise')).toBeOnTheScreen();
    expect(clearButton('Calibration')).toBeDisabled();
  });

  it('keeps everything when Cancel is tapped instead', async () => {
    await storeCalibrationsAndProgram();
    await renderDebug();

    await fireEvent.press(clearButton('Calibration'));
    await fireEvent.press(screen.getByRole('button', { name: 'Cancel' }));

    expect(screen.queryByText("Clear every calibration? This can't be undone.")).toBeNull();
    expect(within(row('Calibration')).getByText('2 exercises calibrated')).toBeOnTheScreen();
    expect(await AsyncStorage.getItem('calibration:bench')).not.toBeNull();
  });

  it('asks about one thing at a time: starting a second clear closes the first question', async () => {
    await storeCalibrationsAndProgram();
    await renderDebug();

    await fireEvent.press(clearButton('Calibration'));
    await fireEvent.press(clearButton('Program'));

    expect(screen.queryByText("Clear every calibration? This can't be undone.")).toBeNull();
    expect(
      within(row('Program')).getByText("Clear the program, with its Day Plan and warmups? This can't be undone.")
    ).toBeOnTheScreen();
    expect(screen.getAllByRole('button', { name: 'Yes, clear' })).toHaveLength(1);
  });

  it('clears everything, including keys the app does not know about, after asking', async () => {
    await storeCalibrationsAndProgram();
    await AsyncStorage.setItem('somethingElse', JSON.stringify('left over'));
    await renderDebug();

    await fireEvent.press(screen.getByRole('button', { name: 'Clear everything' }));
    expect(screen.getByText("Clear everything the app has saved? This can't be undone.")).toBeOnTheScreen();
    expect(await AsyncStorage.getAllKeys()).toHaveLength(4);

    await fireEvent.press(screen.getByRole('button', { name: 'Yes, clear' }));

    await waitFor(() => {
      expect(within(row('Calibration')).getByText('Nothing saved')).toBeOnTheScreen();
    });
    expect(within(row('Program')).getByText('Nothing saved')).toBeOnTheScreen();
    expect(screen.getByText('Cleared everything.')).toBeOnTheScreen();
    expect(await AsyncStorage.getAllKeys()).toHaveLength(0);
  });

  it('says when a clear fails, and leaves the row as it was', async () => {
    await storeCalibrationsAndProgram();
    await renderDebug();
    const multiRemove = jest.spyOn(AsyncStorage, 'multiRemove').mockRejectedValueOnce(new Error('disk full'));

    await fireEvent.press(clearButton('Calibration'));
    await fireEvent.press(screen.getByRole('button', { name: 'Yes, clear' }));

    await waitFor(() => {
      expect(screen.getByText("Couldn't clear that. Try again.")).toBeOnTheScreen();
    });
    expect(within(row('Calibration')).getByText('2 exercises calibrated')).toBeOnTheScreen();
    expect(multiRemove).toHaveBeenCalled();
  });

  it('opens no question when a Clear with nothing saved is tapped', async () => {
    await renderDebug();

    await fireEvent.press(clearButton('My Gym'));

    expect(screen.queryByRole('button', { name: 'Yes, clear' })).toBeNull();
  });

  it('says when what is saved cannot be read, instead of staying on Checking', async () => {
    jest.spyOn(AsyncStorage, 'getAllKeys').mockRejectedValueOnce(new Error('storage unavailable'));

    await render(<DebugScreen />);

    await waitFor(() => {
      expect(screen.getByText("Couldn't read what's saved. Go back and open this screen again.")).toBeOnTheScreen();
    });
  });

  it('leaves the buttons usable when reading again after a clear fails', async () => {
    await storeCalibrationsAndProgram();
    await renderDebug();
    // The clear's own key lookup works; the read afterwards fails.
    jest
      .spyOn(AsyncStorage, 'getAllKeys')
      .mockImplementationOnce(async () => ['calibration:bench', 'calibration:row', 'program'])
      .mockRejectedValueOnce(new Error('storage unavailable'));

    await fireEvent.press(clearButton('Calibration'));
    await fireEvent.press(screen.getByRole('button', { name: 'Yes, clear' }));

    await waitFor(() => {
      expect(screen.getByText("Couldn't read what's saved. Go back and open this screen again.")).toBeOnTheScreen();
    });
    expect(screen.getByRole('button', { name: 'Clear everything' })).toBeEnabled();
  });
});
