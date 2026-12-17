import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, fireEvent, screen } from '@testing-library/react-native';

import { address, goBack, openProgram, program, savedProgram, target } from '@/testing/program';

jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock')
);
jest.mock('@/data/exercises', () => ({
  loadExercises: () => jest.requireActual('@/testing/program').EXERCISES,
}));

const bench = target('bench-press', { weeklySets: 6, reps: 8, weight: 135, restSeconds: 120 });

async function press(name: string | RegExp) {
  await fireEvent.press(screen.getByRole('button', { name }));
}

describe('Weekly target (/program/exercise/[id])', () => {
  beforeEach(() => AsyncStorage.clear());

  it('adds an exercise to the end of the program, creating the program if there is none', async () => {
    await openProgram(['/program', '/program/exercise/squat']);

    await press('Add to program');

    expect((await savedProgram())?.exercises).toEqual([
      { exerciseId: 'squat', weeklySets: 3, reps: null, weight: null, restSeconds: 90 },
    ]);
    expect(address()).toBe('/program');
  });

  it('changes a target in its place, leaving the rest of the program alone', async () => {
    const days = [{ exercises: [{ exerciseId: 'bench-press', sets: 6 }] }];
    const saved = program([bench, target('squat')], { days, warmupExerciseIds: ['cat_cow'] });
    await openProgram(['/program', '/program/group/chest', '/program/exercise/bench-press'], { program: saved });

    await press('One less set a week');
    await press('Save');

    expect(await savedProgram()).toEqual({
      ...saved,
      exercises: [{ ...bench, weeklySets: 5 }, target('squat')],
      updatedAt: expect.any(String),
    });
    expect(address()).toBe('/program/group/chest');
  });

  it('adds to the program as it is when saving, not as it was when the screen opened', async () => {
    await openProgram(['/program', '/program/exercise/squat'], { program: program([]) });
    await AsyncStorage.setItem('program', JSON.stringify(program([bench])));

    await press('Add to program');

    expect((await savedProgram())?.exercises.map((entry) => entry.exerciseId)).toEqual(['bench-press', 'squat']);
  });

  it('saves and goes back once when Save is tapped twice', async () => {
    await openProgram(['/program', '/program/group/chest', '/program/exercise/bench-press'], { program: program([bench]) });
    let finishSaving = () => {};
    const setItem = jest.mocked(AsyncStorage.setItem).mockClear();
    setItem.mockImplementationOnce(() => new Promise<void>((resolve) => (finishSaving = resolve)));

    await press('Save');
    await press('Save');
    await act(async () => finishSaving());

    expect(setItem).toHaveBeenCalledTimes(1);
    expect(address()).toBe('/program/group/chest');
  });

  it('keeps the program when it cannot be read while saving, and lets the user try again', async () => {
    const saved = program([bench]);
    await openProgram(['/program', '/program/exercise/squat'], { program: saved });
    jest.mocked(AsyncStorage.getItem).mockRejectedValueOnce(new Error('busy'));

    await press('Add to program');
    expect(await savedProgram()).toEqual(saved);
    expect(address()).toBe('/program/exercise/squat');

    await press('Add to program');
    expect((await savedProgram())?.exercises).toHaveLength(2);
  });

  it('goes back only once when the user goes back before the save finishes', async () => {
    await openProgram(['/program', '/program/group/chest', '/program/exercise/bench-press'], { program: program([bench]) });
    let finishSaving = () => {};
    jest.mocked(AsyncStorage.setItem).mockImplementationOnce(() => new Promise<void>((resolve) => (finishSaving = resolve)));

    await press('Save');
    await goBack();
    await act(async () => finishSaving());

    expect(address()).toBe('/program/group/chest');
  });

  it('changes nothing on Back', async () => {
    const saved = program([bench]);
    await openProgram(['/program', '/program/exercise/squat'], { program: saved });

    await press('One more set a week');
    await goBack();

    expect(await savedProgram()).toEqual(saved);
  });

  it('removes an exercise from the program and every day, keeping the days', async () => {
    const days = [
      { exercises: [{ exerciseId: 'bench-press', sets: 3 }, { exerciseId: 'squat', sets: 2 }] },
      { exercises: [{ exerciseId: 'bench-press', sets: 3 }] },
    ];
    await openProgram(['/program', '/program/exercise/bench-press'], { program: program([bench, target('squat')], { days }) });

    await press('Remove from program');

    const saved = await savedProgram();
    expect(saved?.exercises).toEqual([target('squat')]);
    expect(saved?.days).toEqual([{ exercises: [{ exerciseId: 'squat', sets: 2 }] }, { exercises: [] }]);
    expect(address()).toBe('/program');
  });

  it('offers removing only an exercise that is in the program', async () => {
    await openProgram(['/program', '/program/exercise/squat'], { program: program([bench]) });

    expect(screen.getByRole('button', { name: 'Add to program' })).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Remove from program' })).not.toBeOnTheScreen();
  });

  it('goes to Program when there is nothing to go back to', async () => {
    await openProgram([], {}, '/program/exercise/squat');

    await press('Add to program');

    expect(address()).toBe('/program');
  });

  it('lets a drag or a tap outside the fields close the keyboard, and Save scroll above it', async () => {
    await openProgram(['/program', '/program/exercise/squat']);

    // Number pads have no return key, so closing one can't depend on the Done toolbar alone (issue #5).
    const scroll = screen.getByTestId('target-scroll');
    expect(scroll.props.keyboardShouldPersistTaps).toBe('handled');
    expect(scroll.props.keyboardDismissMode).toBe('on-drag');
    expect(scroll.props.automaticallyAdjustKeyboardInsets).toBe(true);
  });

  it("says so when the exercise isn't in the app", async () => {
    await openProgram(['/program', '/program/exercise/nonsense']);

    expect(screen.getByText("This exercise isn't in the app.")).toBeOnTheScreen();
  });
});
