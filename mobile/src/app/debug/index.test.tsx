import { fireEvent, render, screen, waitFor, within } from '@testing-library/react-native';
import { setItemAsync } from 'expo-secure-store';
import { SQLiteDatabase } from 'expo-sqlite';

import DebugScreen from './index';
import { deleteEverything } from '@/data/database';
import type { Program } from '@/data/programStorage';
import { calibration } from '@/testing/calibration';
import { failStatements, rowsOf, runSql } from '@/testing/database';
import { press } from '@/testing/press';
import { saveData } from '@/testing/savedData';
import { resetSecureStore, secureStoreContents } from '@/testing/secureStore';

const ROW_LABELS = ['Unfinished workout', 'Workout history', 'Calibration', 'Program', 'My Gym'];

const program: Program = {
  exercises: [{ exerciseId: 'bench', weeklySets: 6, reps: 10, weight: 135, restSeconds: 90 }],
  days: [],
  warmupExerciseIds: [],
  updatedAt: '2026-12-01T00:00:00.000Z',
};

async function storeCalibrationsAndProgram() {
  await saveData({ calibrations: [calibration('bench'), calibration('row')], program });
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
  resetSecureStore();
  await deleteEverything();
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
    expect(await rowsOf('calibration')).toHaveLength(2);
  });

  it('clears only that kind once confirmed, and says so', async () => {
    await storeCalibrationsAndProgram();
    await renderDebug();

    await fireEvent.press(clearButton('Calibration'));
    await press('Yes, clear');

    await waitFor(() => {
      expect(within(row('Calibration')).getByText('Nothing saved')).toBeOnTheScreen();
    });
    expect(screen.getByText('Cleared every calibration.')).toBeOnTheScreen();
    expect(await rowsOf('calibration')).toEqual([]);
    expect(await rowsOf('program')).toHaveLength(1);
    expect(within(row('Program')).getByText('1 exercise')).toBeOnTheScreen();
    expect(clearButton('Calibration')).toBeDisabled();
  });

  it('keeps everything when Cancel is tapped instead', async () => {
    await storeCalibrationsAndProgram();
    await renderDebug();

    await fireEvent.press(clearButton('Calibration'));
    await press('Cancel');

    expect(screen.queryByText("Clear every calibration? This can't be undone.")).toBeNull();
    expect(within(row('Calibration')).getByText('2 exercises calibrated')).toBeOnTheScreen();
    expect(await rowsOf('calibration')).toHaveLength(2);
  });

  it('asks about one thing at a time: starting a second clear closes the first question', async () => {
    await storeCalibrationsAndProgram();
    await renderDebug();

    await fireEvent.press(clearButton('Calibration'));
    await fireEvent.press(clearButton('Program'));

    expect(screen.queryByText("Clear every calibration? This can't be undone.")).toBeNull();
    expect(
      within(row('Program')).getByText("Clear the program, with its days and warmups? This can't be undone.")
    ).toBeOnTheScreen();
    expect(screen.getAllByRole('button', { name: 'Yes, clear' })).toHaveLength(1);
  });

  it('clears everything, including tables the app does not know about, after asking', async () => {
    await storeCalibrationsAndProgram();
    await runSql('CREATE TABLE something_else (id INTEGER)');
    await renderDebug();

    await press('Clear everything');
    expect(screen.getByText("Clear everything you've recorded in the app? This can't be undone.")).toBeOnTheScreen();
    expect(await rowsOf('calibration')).toHaveLength(2);

    await press('Yes, clear');

    await waitFor(() => {
      expect(within(row('Calibration')).getByText('Nothing saved')).toBeOnTheScreen();
    });
    expect(within(row('Program')).getByText('Nothing saved')).toBeOnTheScreen();
    expect(screen.getByText('Cleared everything.')).toBeOnTheScreen();
    await expect(rowsOf('something_else')).rejects.toThrow('no such table');
  });

  it("doesn't sign out when everything is cleared", async () => {
    await setItemAsync('signIn.example.accessToken', 'a token');
    await storeCalibrationsAndProgram();
    await renderDebug();

    await press('Clear everything');
    await press('Yes, clear');

    expect(await screen.findByText('Cleared everything.')).toBeOnTheScreen();
    expect(secureStoreContents()).toEqual({ accessToken: 'a token' });
  });

  it('says when a clear fails, and leaves the row as it was', async () => {
    await storeCalibrationsAndProgram();
    await renderDebug();
    failStatements('DELETE FROM calibration');

    await fireEvent.press(clearButton('Calibration'));
    await press('Yes, clear');

    await waitFor(() => {
      expect(screen.getByText("Couldn't clear that. Try again.")).toBeOnTheScreen();
    });
    expect(within(row('Calibration')).getByText('2 exercises calibrated')).toBeOnTheScreen();
  });

  it('opens no question when a Clear with nothing saved is tapped', async () => {
    await renderDebug();

    await fireEvent.press(clearButton('My Gym'));

    expect(screen.queryByRole('button', { name: 'Yes, clear' })).toBeNull();
  });

  it('says when what is saved cannot be read, instead of staying on Checking', async () => {
    jest.spyOn(SQLiteDatabase.prototype, 'getAllAsync').mockRejectedValueOnce(new Error('storage unavailable'));

    await render(<DebugScreen />);

    await waitFor(() => {
      expect(screen.getByText("Couldn't read what's saved. Go back and open this screen again.")).toBeOnTheScreen();
    });
  });

  it('leaves the buttons usable when reading again after a clear fails', async () => {
    await storeCalibrationsAndProgram();
    await renderDebug();
    // Clearing reads nothing, so only the read afterwards fails.
    jest.spyOn(SQLiteDatabase.prototype, 'getAllAsync').mockRejectedValueOnce(new Error('storage unavailable'));

    await fireEvent.press(clearButton('Calibration'));
    await press('Yes, clear');

    await waitFor(() => {
      expect(screen.getByText("Couldn't read what's saved. Go back and open this screen again.")).toBeOnTheScreen();
    });
    expect(screen.getByRole('button', { name: 'Clear everything' })).toBeEnabled();
  });
});
