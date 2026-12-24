import { act, fireEvent, screen, waitFor, within } from '@testing-library/react-native';
import { router } from 'expo-router';
import { renderRouter } from 'expo-router/testing-library';
import { Text } from 'react-native';

import RootLayout from '@/app/_layout';
import CalibrationForm from '@/app/calibrate/[id]';
import CalibrationGroupScreen from '@/app/calibrate/group/[group]';
import CalibrationScreen from '@/app/calibrate';
import { getCalibration } from '@/data/calibrationStorage';
import type { CalibrationResult } from '@/data/calibrationStorage';
import { deleteEverything } from '@/data/database';
import { holdNext, runSql } from '@/testing/database';
import { pressWithoutWaiting } from '@/testing/press';
import { address } from '@/testing/program';
import { saveData } from '@/testing/savedData';

// Runs Calibration's screens together, with the real router and the real
// storage code, so the tests can follow the user from screen to screen.

jest.mock('@/data/exercises', () => {
  const exercise = (name: string, primaryMuscles: string[], secondaryMuscles: string[], equipment: string) => ({
    id: name.toLowerCase().replace(/ /g, '-'),
    name,
    primaryMuscles,
    secondaryMuscles,
    equipment: [equipment],
  });
  // Not in the order they're listed in, which is by how many muscle groups they work.
  const exercises = [
    exercise('Band Curl', ['biceps'], [], 'band'),
    exercise('Dumbbell Fly', ['chest'], [], 'dumbbell'),
    exercise('Dumbbell Curl', ['biceps'], [], 'dumbbell'),
    exercise('Bench Press', ['chest'], ['triceps'], 'barbell'),
    exercise('Pull-Up', ['lats'], ['chest'], 'bodyweight'),
    exercise('Barbell Lunge', ['glutes', 'quads'], ['calves'], 'barbell'),
    exercise('Calf Raise', ['calves'], [], 'bodyweight'),
    exercise('Fat Grip Curl', ['biceps'], ['forearms'], 'dumbbell'),
    exercise('Everything Else', ['upper_back', 'shoulders', 'hamstrings'], ['core', 'forearms'], 'machine'),
    exercise('Neck Tilt', [], [], 'none'),
  ];
  return { loadExercises: () => exercises };
});

function calibration(exerciseId: string): CalibrationResult {
  return {
    exerciseId,
    repsCompleted: 12,
    weightUsed: 135,
    time: { kind: 'precise', seconds: 45 },
    effort: 4,
    notes: '',
    calibratedAt: '2026-01-01T00:00:00.000Z',
  };
}

/** Starts the app at this address, with no screen behind it. */
async function startAt(initialUrl: string) {
  await renderRouter(
    {
      _layout: RootLayout,
      index: () => <Text>Home</Text>,
      'calibrate/index': CalibrationScreen,
      'calibrate/group/[group]': CalibrationGroupScreen,
      'calibrate/[id]': CalibrationForm,
    },
    { initialUrl }
  );
}

/** Opens Calibration from home, with these exercises calibrated and, if given, a gym with `gym` saved. */
async function openCalibration(calibrated: string[] = [], gym?: string[]) {
  await saveData({
    calibrations: calibrated.map(calibration),
    gym: gym && { equipment: gym, updatedAt: '2026-01-01T00:00:00.000Z' },
  });
  await startAt('/');
  await reopen();
}

async function reopen() {
  await act(async () => router.push('/calibrate'));
  await waitFor(() => expect(screen.getByTestId('calibration-group-chest')).toBeOnTheScreen());
}

async function goBack() {
  await act(async () => router.back());
}

async function openGroup(group: string) {
  await fireEvent.press(screen.getByTestId(`calibration-group-${group}`));
  await waitFor(() => expect(screen.getByText('Not calibrated')).toBeOnTheScreen());
}

async function press(name: string | RegExp) {
  await fireEvent.press(screen.getByRole('button', { name }));
}

/** The exercises listed on the screen showing, top to bottom. */
function listed(): string[] {
  return screen.queryAllByTestId(/^exercise-card-/).map((card) => String(card.props.testID).replace('exercise-card-', ''));
}

/** The muscle groups in a section, top to bottom. */
function groupsIn(testID: string): string[] {
  const section = screen.queryByTestId(testID);
  return section
    ? within(section)
        .getAllByTestId(/^calibration-group-/)
        .map((row) => String(row.props.testID).replace('calibration-group-', ''))
    : [];
}

/** Fills in the calibration form that's showing, without saving it. */
async function fillIn({ weight }: { weight?: string } = {}) {
  await fireEvent.changeText(screen.getByLabelText('Time taken (seconds)'), '40');
  await fireEvent.changeText(screen.getByLabelText('Reps completed'), '15');
  if (weight) {
    await fireEvent.changeText(screen.getByLabelText(/^Weight used/), weight);
  }
  await press('Enjoyment: thumbs up');
}

/** Fills in and saves the calibration form that's showing. */
async function calibrate(values: { weight?: string } = {}) {
  await fillIn(values);
  await press('Save');
}

afterEach(async () => {
  jest.restoreAllMocks();
  await deleteEverything();
});

describe('muscle groups', () => {
  it('sets every group apart as not covered with nothing calibrated', async () => {
    await openCalibration();

    expect(screen.getByText('Not covered yet (12)')).toBeOnTheScreen();
    expect(groupsIn('covered-groups')).toEqual([]);
  });

  it('counts direct and indirect exercises, and counts a group worked only indirectly as covered', async () => {
    await openCalibration(['bench-press', 'pull-up']);

    expect(groupsIn('covered-groups')).toEqual(['chest', 'lats', 'triceps']);
    expect(screen.getByTestId('calibration-group-chest')).toHaveTextContent(/1 direct · 1 indirect/);
    expect(screen.getByTestId('calibration-group-lats')).toHaveTextContent(/Lats1 direct›/);
    expect(screen.getByTestId('calibration-group-triceps')).toHaveTextContent(/Triceps1 indirect›/);
    expect(screen.getByText('Not covered yet (9)')).toBeOnTheScreen();
  });

  it('sets no group apart, and keeps their order, once all are covered', async () => {
    await openCalibration(['bench-press', 'pull-up', 'barbell-lunge', 'fat-grip-curl', 'everything-else']);

    expect(screen.queryByText(/Not covered yet/)).not.toBeOnTheScreen();
    expect(groupsIn('covered-groups')).toEqual([
      'chest',
      'upper_back',
      'lats',
      'shoulders',
      'glutes',
      'quads',
      'hamstrings',
      'biceps',
      'triceps',
      'core',
      'calves',
      'forearms',
    ]);
  });

  it("counts an exercise the gym can't do, and ignores a damaged calibration", async () => {
    await saveData({ calibrations: [calibration('pull-up')] });
    await runSql("UPDATE calibration SET notes = x'00'");
    await openCalibration(['bench-press'], ['dumbbell']);

    expect(groupsIn('covered-groups')).toEqual(['chest', 'triceps']);
  });
});

describe('a muscle group', () => {
  it('lists direct exercises before indirect ones, apart from the calibrated ones', async () => {
    await openCalibration(['barbell-lunge']);
    await openGroup('calves');

    expect(listed()).toEqual(['calf-raise']);

    await press('Calibrated (1)');
    expect(listed()).toEqual(['barbell-lunge']);
    expect(screen.getByText('Works it indirectly')).toBeOnTheScreen();
    expect(screen.getByText('12 reps at 135 lbs 👍')).toBeOnTheScreen();
  });

  it('puts exercises that work it directly first, even ones that work fewer groups', async () => {
    await openCalibration();
    await openGroup('forearms');
    expect(listed()).toEqual(['everything-else', 'fat-grip-curl']);

    await goBack();
    await openGroup('chest');
    expect(listed()).toEqual(['bench-press', 'dumbbell-fly', 'pull-up']);
  });

  it('moves an exercise to the calibrated ones once it is calibrated, keeping the filters', async () => {
    await openCalibration([], ['barbell']);
    await openGroup('calves');
    await press('Remove Barbell');
    expect(listed()).toEqual(['calf-raise']);

    await fireEvent.press(screen.getByTestId('exercise-card-calf-raise'));
    await calibrate();
    await waitFor(() => expect(screen.getByText('Calibrated (1)')).toBeOnTheScreen());

    expect(listed()).toEqual([]);
    expect(screen.getByText('No exercises match these filters.')).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Remove Barbell' })).not.toBeOnTheScreen();

    await press('Calibrated (1)');
    expect(screen.getByText('15 reps 👍')).toBeOnTheScreen();

    await goBack();
    await waitFor(() => expect(groupsIn('covered-groups')).toEqual(['calves']));
  });

  it('goes back only once when the user goes back before the save finishes', async () => {
    await openCalibration();
    await openGroup('chest');
    await fireEvent.press(screen.getByTestId('exercise-card-bench-press'));
    await fillIn({ weight: '95' });
    const saving = holdNext('withTransactionAsync');

    await pressWithoutWaiting(screen.getByRole('button', { name: 'Save' }));
    await act(async () => saving.reached);
    await goBack();
    expect(address()).toBe('/calibrate/group/chest');
    await act(async () => saving.release());
    // Waits for the save, and then for anything the form does after it.
    await act(async () => void (await getCalibration('bench-press')));

    expect(address()).toBe('/calibrate/group/chest');
    expect(await getCalibration('bench-press')).toMatchObject({ repsCompleted: 15, weightUsed: 95 });
    await waitFor(() => expect(screen.getByText('Calibrated (1)')).toBeOnTheScreen());
  });

  it("never hides a calibrated exercise the gym can't do", async () => {
    await openCalibration(['band-curl'], ['dumbbell']);
    await openGroup('biceps');
    await press('Calibrated (1)');

    expect(listed()).toEqual(['band-curl']);
  });
});

describe('the form opened from a link', () => {
  it('goes to Calibration after saving when there is no screen to go back to', async () => {
    await startAt('/calibrate/bench-press');
    await calibrate({ weight: '95' });

    await waitFor(() => expect(address()).toBe('/calibrate'));
    expect(await getCalibration('bench-press')).toMatchObject({ repsCompleted: 15, weightUsed: 95 });
    await waitFor(() => expect(screen.getByTestId('calibration-group-chest')).toHaveTextContent(/1 direct/));
  });

  it("can't be gone back to once it has saved, since it would ignore Save", async () => {
    await startAt('/calibrate/bench-press');
    await calibrate({ weight: '95' });
    await waitFor(() => expect(address()).toBe('/calibrate'));

    expect(router.canGoBack()).toBe(false);
  });
});

describe('filters', () => {
  it("starts with the gym's equipment, which can be removed, added to and put back", async () => {
    await openCalibration([], ['dumbbell']);
    await openGroup('biceps');
    expect(listed()).toEqual(['fat-grip-curl', 'dumbbell-curl']);
    expect(screen.queryByRole('button', { name: 'Add my gym' })).not.toBeOnTheScreen();

    await press('Clear filters');
    expect(listed()).toEqual(['fat-grip-curl', 'band-curl', 'dumbbell-curl']);

    await press('Filters');
    const sheet = within(screen.getByTestId('filters'));
    await fireEvent.press(sheet.getByRole('button', { name: 'Band' }));
    await fireEvent.press(sheet.getByRole('button', { name: 'Show 1 exercise' }));
    expect(listed()).toEqual(['band-curl']);

    await press('Add my gym');
    expect(listed()).toEqual(['fat-grip-curl', 'band-curl', 'dumbbell-curl']);
    expect(screen.getByRole('button', { name: 'Remove Band' })).toBeOnTheScreen();
  });

  it('chooses no equipment, and offers no gym, with none saved', async () => {
    await openCalibration();
    await openGroup('biceps');

    expect(listed()).toEqual(['fat-grip-curl', 'band-curl', 'dumbbell-curl']);
    expect(screen.queryByRole('button', { name: 'Add my gym' })).not.toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: /^Remove / })).not.toBeOnTheScreen();
  });

  it('shows how many exercises another muscle group would leave, and narrows to ones that work both', async () => {
    await openCalibration();
    await openGroup('biceps');
    await press('Filters');
    const sheet = within(screen.getByTestId('filters'));

    expect(sheet.getByRole('button', { name: 'Also works Calves, 0 left' })).toBeOnTheScreen();
    expect(sheet.queryByRole('button', { name: /Also works Biceps/ })).not.toBeOnTheScreen();
    await fireEvent.press(sheet.getByRole('button', { name: 'Also works Forearms, 1 left' }));
    await fireEvent.press(sheet.getByRole('button', { name: 'Done' }));

    expect(listed()).toEqual(['fat-grip-curl']);
    expect(screen.getByText('1 exercise')).toBeOnTheScreen();
    expect(screen.getByText('Also forearms ✕')).toBeOnTheScreen();
  });

  it('counts what another muscle group would leave with the filters already in use', async () => {
    await openCalibration([], ['dumbbell']);
    await openGroup('forearms');
    await press('Filters');
    const sheet = within(screen.getByTestId('filters'));

    expect(sheet.getByRole('button', { name: 'Also works Hamstrings, 0 left' })).toBeOnTheScreen();
    await fireEvent.press(sheet.getByRole('button', { name: 'Clear equipment' }));
    expect(sheet.getByRole('button', { name: 'Also works Hamstrings, 1 left' })).toBeOnTheScreen();
    await fireEvent.press(sheet.getByRole('button', { name: 'Also works Biceps, 1 left' }));
    expect(sheet.getByRole('button', { name: 'Also works Hamstrings, 0 left' })).toBeOnTheScreen();
  });

  it('keeps the other filters when one is removed, and when the gym is added back', async () => {
    await openCalibration([], ['dumbbell']);
    await openGroup('biceps');
    await press('Remove Bodyweight');
    await press('Filters');
    const sheet = within(screen.getByTestId('filters'));
    await fireEvent.press(sheet.getByRole('button', { name: 'Also works Forearms, 1 left' }));
    await fireEvent.press(sheet.getByRole('button', { name: 'Done' }));

    await press('Add my gym');
    expect(screen.getByRole('button', { name: 'Remove Bodyweight' })).toBeOnTheScreen();
    expect(listed()).toEqual(['fat-grip-curl']);

    await press('Remove Also forearms');
    expect(screen.getByRole('button', { name: 'Remove Dumbbell' })).toBeOnTheScreen();
    expect(listed()).toEqual(['fat-grip-curl', 'dumbbell-curl']);
  });

  it('keeps the equipment for the next muscle group but not the other muscle groups', async () => {
    await openCalibration();
    await openGroup('biceps');
    await press('Filters');
    const sheet = within(screen.getByTestId('filters'));
    await fireEvent.press(sheet.getByRole('button', { name: 'Dumbbell' }));
    await fireEvent.press(sheet.getByRole('button', { name: 'Also works Forearms, 1 left' }));
    await fireEvent.press(sheet.getByRole('button', { name: 'Done' }));
    await goBack();
    await openGroup('chest');

    expect(listed()).toEqual(['dumbbell-fly']);
    expect(screen.getByRole('button', { name: 'Remove Dumbbell' })).toBeOnTheScreen();
  });

  it('starts over the next time Calibration is opened', async () => {
    await openCalibration([], ['dumbbell']);
    await openGroup('biceps');
    await press('Clear filters');
    await goBack();
    await goBack();
    await reopen();
    await openGroup('biceps');

    expect(listed()).toEqual(['fat-grip-curl', 'dumbbell-curl']);
  });
});

describe('searching', () => {
  it("finds every exercise, with ones the gym can't do last", async () => {
    await openCalibration(['dumbbell-curl'], ['dumbbell']);
    await fireEvent.changeText(screen.getByLabelText('Search all exercises'), 'CURL');

    expect(listed()).toEqual(['fat-grip-curl', 'dumbbell-curl', 'band-curl']);
    expect(screen.getByText("Needs equipment your gym doesn't have")).toBeOnTheScreen();
    expect(screen.getByText('12 reps at 135 lbs 👍')).toBeOnTheScreen();
  });

  it("can calibrate an exercise the gym can't do", async () => {
    await openCalibration([], ['dumbbell']);
    await fireEvent.changeText(screen.getByLabelText('Search all exercises'), 'band curl');
    await fireEvent.press(screen.getByTestId('exercise-card-band-curl'));
    await calibrate();

    await waitFor(() => expect(screen.getByText('15 reps 👍')).toBeOnTheScreen());
  });

  it('finds an exercise that lists no muscle groups', async () => {
    await openCalibration();
    await fireEvent.changeText(screen.getByLabelText('Search all exercises'), 'neck');

    expect(listed()).toEqual(['neck-tilt']);
  });

  it('keeps the search after calibrating one, with its result showing', async () => {
    await openCalibration();
    await fireEvent.changeText(screen.getByLabelText('Search all exercises'), 'bench');
    await fireEvent.press(screen.getByTestId('exercise-card-bench-press'));
    await calibrate({ weight: '95' });

    await waitFor(() => expect(screen.getByText('15 reps at 95 lbs 👍')).toBeOnTheScreen());
  });

  it('says when nothing has that name', async () => {
    await openCalibration();
    await fireEvent.changeText(screen.getByLabelText('Search all exercises'), 'zzz');

    expect(screen.getByText('No exercise has “zzz” in its name.')).toBeOnTheScreen();
  });
});
