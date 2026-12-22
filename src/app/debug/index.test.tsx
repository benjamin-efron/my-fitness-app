import { fireEvent, render, screen, waitFor, within } from '@testing-library/react-native';

import DebugScreen from './index';
import type { CalibrationResult } from '@/data/calibrationStorage';
import { getCalibration } from '@/data/calibrationStorage';
import * as debugData from '@/data/debugData';
import { clearAllData } from '@/data/debugData';
import { getProgram } from '@/data/programStorage';
import type { Program } from '@/data/programStorage';
import { seedSavedData } from '@/data/seed';
import { failNext, replaceWithOlderShape, sql } from '@/testing/database';
import { openProgram } from '@/testing/program';

jest.mock('@/data/exercises', () => ({
  loadExercises: () => jest.requireActual('@/testing/program').EXERCISES,
}));

const ROW_LABELS = ['Unfinished workout', 'Workout history', 'Calibration', 'Program', 'My Gym'];

const calibration = (exerciseId: string): CalibrationResult => ({
  exerciseId,
  repsCompleted: 10,
  weightUsed: 100,
  time: { kind: 'precise', seconds: 40 },
  effort: 3,
  notes: '',
  calibratedAt: '2026-12-01T00:00:00.000Z',
});

const program: Program = {
  exercises: [{ exerciseId: 'bench', weeklySets: 6, reps: 10, weight: 135, restSeconds: 90 }],
  days: [],
  warmupExerciseIds: [],
  updatedAt: '2026-12-01T00:00:00.000Z',
};

async function storeCalibrationsAndProgram() {
  await seedSavedData({ calibrations: [calibration('bench'), calibration('row')], program });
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
  await clearAllData();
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
    expect(await getCalibration('bench')).not.toBeNull();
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
    expect(await getCalibration('bench')).toBeNull();
    expect(await getCalibration('row')).toBeNull();
    expect(await getProgram()).toEqual(program);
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
    expect(await getCalibration('bench')).not.toBeNull();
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
    await sql("CREATE TABLE something_else (note TEXT); INSERT INTO something_else VALUES ('left over')");
    await renderDebug();

    await fireEvent.press(screen.getByRole('button', { name: 'Clear everything' }));
    expect(screen.getByText("Clear everything the app has saved? This can't be undone.")).toBeOnTheScreen();
    expect(await getProgram()).toEqual(program);

    await fireEvent.press(screen.getByRole('button', { name: 'Yes, clear' }));

    await waitFor(() => {
      expect(within(row('Calibration')).getByText('Nothing saved')).toBeOnTheScreen();
    });
    expect(within(row('Program')).getByText('Nothing saved')).toBeOnTheScreen();
    expect(screen.getByText('Cleared everything.')).toBeOnTheScreen();
    expect(await getCalibration('bench')).toBeNull();
    expect(await getProgram()).toBeNull();
    await expect(sql('SELECT * FROM something_else')).rejects.toThrow('no such table');
  });

  it('says when a clear fails, and leaves the row as it was', async () => {
    await storeCalibrationsAndProgram();
    await renderDebug();
    // Clearing calibration drops its table first.
    await failNext('execAsync', new Error('disk full'));

    await fireEvent.press(clearButton('Calibration'));
    await fireEvent.press(screen.getByRole('button', { name: 'Yes, clear' }));

    await waitFor(() => {
      expect(screen.getByText("Couldn't clear that. Try again.")).toBeOnTheScreen();
    });
    expect(within(row('Calibration')).getByText('2 exercises calibrated')).toBeOnTheScreen();
    expect(await getCalibration('bench')).not.toBeNull();
  });

  it('opens no question when a Clear with nothing saved is tapped', async () => {
    await renderDebug();

    await fireEvent.press(clearButton('My Gym'));

    expect(screen.queryByRole('button', { name: 'Yes, clear' })).toBeNull();
  });

  it('says when what is saved cannot be read, instead of staying on Checking', async () => {
    jest.spyOn(debugData, 'summarizeSavedData').mockRejectedValueOnce(new Error('storage unavailable'));

    await render(<DebugScreen />);

    await waitFor(() => {
      expect(screen.getByText("Couldn't read what's saved. Go back and open this screen again.")).toBeOnTheScreen();
    });
  });

  it('leaves the buttons usable when reading again after a clear fails', async () => {
    await storeCalibrationsAndProgram();
    await renderDebug();
    // The clear works; the read afterwards fails.
    jest.spyOn(debugData, 'summarizeSavedData').mockRejectedValueOnce(new Error('storage unavailable'));

    await fireEvent.press(clearButton('Calibration'));
    await fireEvent.press(screen.getByRole('button', { name: 'Yes, clear' }));

    await waitFor(() => {
      expect(screen.getByText("Couldn't read what's saved. Go back and open this screen again.")).toBeOnTheScreen();
    });
    expect(screen.getByRole('button', { name: 'Clear everything' })).toBeEnabled();
  });

  it('opens with a program an older version saved, shows it as saved but unreadable, and once cleared a new program can be built', async () => {
    await seedSavedData({ calibrations: [calibration('bench')] });
    await replaceWithOlderShape('program');

    await renderDebug();

    expect(within(row('Program')).getByText("Saved, but can't be read")).toBeOnTheScreen();
    expect(within(row('Calibration')).getByText('1 exercise calibrated')).toBeOnTheScreen();

    await fireEvent.press(clearButton('Program'));
    await fireEvent.press(screen.getByRole('button', { name: 'Yes, clear' }));
    await waitFor(() => {
      expect(within(row('Program')).getByText('Nothing saved')).toBeOnTheScreen();
    });
    await screen.unmount();

    // Opens on what the debug screen left, without seeding anything.
    await openProgram(['/program', '/program/exercise/squat'], null);
    await fireEvent.press(screen.getByRole('button', { name: 'Add to program' }));

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /^Squat/ })).toBeOnTheScreen();
    });
    expect((await getProgram())?.exercises).toEqual([
      { exerciseId: 'squat', weeklySets: 3, reps: null, weight: null, restSeconds: 90 },
    ]);
    expect(await getCalibration('bench')).not.toBeNull();
  });
});
