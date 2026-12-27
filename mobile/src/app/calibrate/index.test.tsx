import { createRef } from 'react';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react-native';
import { router } from 'expo-router';
import { ScrollView } from 'react-native';
import type { ScrollViewInstance } from 'react-native';

import CalibrationForm from '@/app/calibrate/[id]';
import CalibrationGroupScreen from '@/app/calibrate/group/[group]';
import CalibrationScreen from '@/app/calibrate';
import { getCalibration } from '@/data/calibrationStorage';
import { deleteEverything } from '@/data/database';
import { calibration } from '@/testing/calibration';
import { holdNext, runSql } from '@/testing/database';
import { address, goBack, openOnTop, startAt } from '@/testing/navigation';
import { afterSaving, press, pressWithoutWaiting } from '@/testing/press';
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

const SCREENS = {
  'calibrate/index': CalibrationScreen,
  'calibrate/group/[group]': CalibrationGroupScreen,
  'calibrate/[id]': CalibrationForm,
};

const RESULT = { repsCompleted: 12, weightUsed: 135, time: { kind: 'precise', seconds: 45 }, effort: 4 } as const;

/** Opens Calibration from home, with these exercises calibrated and, if given, a gym with `gym` saved. */
async function openCalibration(calibrated: string[] = [], gym?: string[]) {
  await saveData({
    calibrations: calibrated.map((id) => calibration(id, RESULT)),
    gym: gym && { equipment: gym, updatedAt: '2026-01-01T00:00:00.000Z' },
  });
  await startAt('/', SCREENS);
  await reopen();
}

async function reopen() {
  await openOnTop('/calibrate');
  await waitFor(() => expect(screen.getByTestId('calibration-group-chest')).toBeOnTheScreen());
}

async function openGroup(group: string) {
  await fireEvent.press(screen.getByTestId(`calibration-group-${group}`));
  await waitFor(() => expect(screen.getByText('Not calibrated')).toBeOnTheScreen());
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

/**
 * Catches the lists on screen being scrolled. Every ScrollView in tests shares
 * one mock, whose getScrollResponder returns nothing, so this has it return
 * something to scroll.
 */
async function catchScrolling() {
  const ref = createRef<ScrollViewInstance>();
  const { unmount } = await render(<ScrollView ref={ref} />);
  const scrollTo = jest.fn();
  jest.mocked(ref.current!.getScrollResponder).mockReturnValue({ scrollTo } as never);
  await unmount();
  return scrollTo;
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
    await saveData({ calibrations: [calibration('pull-up', RESULT)] });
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
    await afterSaving();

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
    await startAt('/calibrate/bench-press', SCREENS);
    await calibrate({ weight: '95' });

    await waitFor(() => expect(address()).toBe('/calibrate'));
    expect(await getCalibration('bench-press')).toMatchObject({ repsCompleted: 15, weightUsed: 95 });
    await waitFor(() => expect(screen.getByTestId('calibration-group-chest')).toHaveTextContent(/1 direct/));
  });

  it("can't be gone back to once it has saved, since it would ignore Save", async () => {
    await startAt('/calibrate/bench-press', SCREENS);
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

describe('searching a muscle group', () => {
  const search = (group: string, text: string) =>
    fireEvent.changeText(screen.getByLabelText(`Search ${group} exercises`), text);

  it("lists only the group's exercises with that name", async () => {
    await openCalibration();
    await openGroup('biceps');
    await search('biceps', 'fat');
    expect(listed()).toEqual(['fat-grip-curl']);

    await search('biceps', 'bench');
    expect(listed()).toEqual([]);
  });

  it('keeps direct exercises before indirect ones', async () => {
    await openCalibration();
    await openGroup('chest');
    await search('chest', 'u');

    expect(listed()).toEqual(['dumbbell-fly', 'pull-up']);
  });

  it('searches the calibrated ones too, and counts the matches', async () => {
    await openCalibration(['dumbbell-curl', 'fat-grip-curl']);
    await openGroup('biceps');
    await search('biceps', 'dumbbell');

    expect(listed()).toEqual([]);
    expect(screen.getByText('Nothing left to calibrate here has “dumbbell” in its name.')).toBeOnTheScreen();

    await press('Calibrated (1)');
    expect(listed()).toEqual(['dumbbell-curl']);
    expect(screen.getByLabelText('Search biceps exercises')).toHaveProp('value', 'dumbbell');
  });

  it('says when no calibrated one has that name', async () => {
    await openCalibration();
    await openGroup('biceps');
    await search('biceps', ' zzz ');
    await press('Calibrated (0)');
    expect(screen.getByText('Nothing calibrated here has “zzz” in its name.')).toBeOnTheScreen();

    await search('biceps', '');
    expect(screen.getByText('Nothing calibrated for this muscle group yet.')).toBeOnTheScreen();
  });

  it('applies the search and the filters together', async () => {
    await openCalibration([], ['dumbbell']);
    await openGroup('biceps');
    await search('biceps', 'band');
    expect(listed()).toEqual([]);
    expect(screen.getByText('No exercises match these filters.')).toBeOnTheScreen();
    expect(screen.queryByText(/in its name/)).not.toBeOnTheScreen();

    await press('Clear filters');
    expect(listed()).toEqual(['band-curl']);
    expect(screen.getByLabelText('Search biceps exercises')).toHaveProp('value', 'band');
    expect(screen.getByText('1 exercise')).toBeOnTheScreen();
  });

  it("doesn't blame the filters when no name matches", async () => {
    await openCalibration([], ['dumbbell']);
    await openGroup('biceps');
    await search('biceps', 'zzz');

    expect(screen.getByText('Nothing left to calibrate here has “zzz” in its name.')).toBeOnTheScreen();
    expect(screen.queryByText('No exercises match these filters.')).not.toBeOnTheScreen();
  });

  it('blames neither the filters nor a search when everything is calibrated', async () => {
    await openCalibration(['pull-up'], ['dumbbell']);
    await openGroup('lats');

    expect(screen.getByText('0 exercises')).toBeOnTheScreen();
    expect(screen.queryByText('No exercises match these filters.')).not.toBeOnTheScreen();
    expect(screen.queryByText(/Nothing left to calibrate here/)).not.toBeOnTheScreen();
  });

  it('treats only spaces as no search', async () => {
    await openCalibration();
    await openGroup('biceps');
    await search('biceps', '  ');
    expect(listed()).toEqual(['fat-grip-curl', 'band-curl', 'dumbbell-curl']);

    await press('Calibrated (0)');
    expect(screen.getByText('Nothing calibrated for this muscle group yet.')).toBeOnTheScreen();
  });

  it('counts only matches when choosing another muscle group', async () => {
    await openCalibration();
    await openGroup('biceps');
    await search('biceps', 'band');
    await press('Filters');

    const sheet = within(screen.getByTestId('filters'));
    expect(sheet.getByRole('button', { name: 'Also works Forearms, 0 left' })).toBeOnTheScreen();
  });

  it('keeps the search after calibrating one', async () => {
    await openCalibration();
    await openGroup('biceps');
    await search('biceps', 'curl');
    await fireEvent.press(screen.getByTestId('exercise-card-fat-grip-curl'));
    await calibrate({ weight: '30' });
    await waitFor(() => expect(screen.getByText('Calibrated (1)')).toBeOnTheScreen());

    expect(screen.getByLabelText('Search biceps exercises')).toHaveProp('value', 'curl');
    expect(listed()).toEqual(['band-curl', 'dumbbell-curl']);
  });

  it('goes back to the top when the search or filters change, but not after calibrating one', async () => {
    const scrollTo = await catchScrolling();
    const top = { y: 0, animated: false };
    await openCalibration([], ['dumbbell']);
    await openGroup('biceps');

    scrollTo.mockClear();
    await search('biceps', 'curl');
    expect(scrollTo).toHaveBeenCalledWith(top);

    scrollTo.mockClear();
    await press('Clear filters');
    expect(scrollTo).toHaveBeenCalledWith(top);

    scrollTo.mockClear();
    await fireEvent.press(screen.getByTestId('exercise-card-fat-grip-curl'));
    await calibrate({ weight: '30' });
    await waitFor(() => expect(screen.getByText('Calibrated (1)')).toBeOnTheScreen());
    expect(scrollTo).not.toHaveBeenCalled();

    await press('Calibrated (1)');
    scrollTo.mockClear();
    await search('biceps', 'fat');
    expect(scrollTo).toHaveBeenCalledWith(top);
  });

  it('starts empty for the next muscle group', async () => {
    await openCalibration();
    await openGroup('biceps');
    await search('biceps', 'curl');
    await goBack();
    await openGroup('chest');

    expect(screen.getByLabelText('Search chest exercises')).toHaveProp('value', '');
    expect(listed()).toEqual(['bench-press', 'dumbbell-fly', 'pull-up']);
  });
});
