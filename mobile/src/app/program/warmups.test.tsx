import { fireEvent, screen } from '@testing-library/react-native';

import { deleteEverything } from '@/data/database';
import { goBack } from '@/testing/navigation';
import { press } from '@/testing/press';
import { openProgram, program, savedProgram, target } from '@/testing/program';

jest.mock('@/data/exercises', () => ({
  loadExercises: () => jest.requireActual('@/testing/program').EXERCISES,
}));

describe('Warmup (/program/warmups)', () => {
  afterEach(deleteEverything);

  it('saves each warmup as it is turned on or off, leaving the rest of the program alone', async () => {
    await openProgram(['/program', '/program/warmups'], {
      program: program([target('squat')], { warmupExerciseIds: ['hip_circles'] }),
    });
    expect(screen.getByLabelText('Hip Circles / Leg Swings').props.value).toBe(true);
    expect(screen.getByLabelText('Cat-Cow').props.value).toBe(false);

    await fireEvent(screen.getByLabelText('Cat-Cow'), 'valueChange', true);
    expect((await savedProgram())?.warmupExerciseIds).toEqual(['hip_circles', 'cat_cow']);

    await fireEvent(screen.getByLabelText('Hip Circles / Leg Swings'), 'valueChange', false);
    expect((await savedProgram())?.warmupExerciseIds).toEqual(['cat_cow']);
    expect((await savedProgram())?.exercises).toEqual([target('squat')]);
  });

  it('can be chosen before any exercises are', async () => {
    await openProgram(['/program', '/program/warmups']);

    await fireEvent(screen.getByLabelText('Cat-Cow'), 'valueChange', true);

    expect(await savedProgram()).toMatchObject({ exercises: [], warmupExerciseIds: ['cat_cow'] });
  });

  it('shows the chosen ones in the program after going back, in menu order', async () => {
    await openProgram(['/program', '/program/warmups']);
    await fireEvent(screen.getByLabelText('Cat-Cow'), 'valueChange', true);
    await fireEvent(screen.getByLabelText('Arm Circles'), 'valueChange', true);

    await goBack();
    await press('Exercises');

    expect(screen.getByText('Arm Circles, Cat-Cow')).toBeOnTheScreen();
  });
});
