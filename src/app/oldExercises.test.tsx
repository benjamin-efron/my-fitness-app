import { screen } from '@testing-library/react-native';
import type { ComponentType } from 'react';

import CalibrationForm from '@/app/calibrate/[id]';
import Calibrate from '@/app/calibrate/index';
import CalibrateGroup from '@/app/calibrate/group/[group]';
import History from '@/app/history/index';
import Program from '@/app/program/index';
import ProgramExercise from '@/app/program/exercise/[id]';
import ProgramGroup from '@/app/program/group/[group]';
import Pick from '@/app/program/pick';
import Workout from '@/app/workout/index';
import { deleteEverything } from '@/data/database';
import { calibration } from '@/testing/calibration';
import { startAt } from '@/testing/navigation';
import { program, target } from '@/testing/program';
import { saveData } from '@/testing/savedData';

/** Saved data can name exercises that a newer exercise list no longer has. Uses the real list. */

const GONE = 'exercise_that_is_gone';

const SCREENS: Record<string, ComponentType> = {
  'calibrate/index': Calibrate,
  'calibrate/[id]': CalibrationForm,
  'calibrate/group/[group]': CalibrateGroup,
  'history/index': History,
  'program/index': Program,
  'program/exercise/[id]': ProgramExercise,
  'program/group/[group]': ProgramGroup,
  'program/pick': Pick,
  'workout/index': Workout,
};

const days = [
  {
    exercises: [
      { exerciseId: GONE, sets: 3 },
      { exerciseId: 'pull_up', sets: 3 },
    ],
  },
];

const logged = { exerciseId: GONE, name: 'Old Lift', plannedSets: 1, plannedReps: 8, plannedWeight: null };

beforeEach(() =>
  saveData({
    calibrations: [calibration(GONE), calibration('pull_up')],
    program: { ...program([target(GONE, { weeklySets: 3 }), target('pull_up', { weeklySets: 3 })]), days },
    workouts: [
      {
        dayNumber: 1,
        startedAt: '2026-01-05T18:00:00.000Z',
        finishedAt: '2026-01-05T19:00:00.000Z',
        exercises: [{ ...logged, sets: [{ reps: 8, weight: null }] }],
      },
    ],
  })
);

afterEach(deleteEverything);

describe('with saved data for an exercise that is no longer in the list', () => {
  it.each([
    ['/calibrate', /Not covered yet/],
    ['/calibrate/group/lats', /Calibrated \(1\)/],
    ['/program', /^Pull-Up/],
    ['/program?tab=days', /Pull-Up/],
    ['/program/group/lats', /^Pull-Up/],
    ['/program/pick', /^Pull-Up/],
    ['/workout', /Pull-Up/],
    ['/history', /Day 1/],
  ])('opens %s', async (address, shown) => {
    await startAt(address, SCREENS);

    expect((await screen.findAllByText(shown)).length).toBeGreaterThan(0);
  });

  it('goes on with an unfinished workout that has it', async () => {
    await saveData({
      currentWorkout: {
        dayNumber: 1,
        startedAt: '2026-01-06T18:00:00.000Z',
        exercises: [{ ...logged, sets: [{ reps: 8, weight: null, done: false }] }],
      },
    });
    await startAt('/workout', SCREENS);

    expect(await screen.findByRole('button', { name: 'Complete set 1 of Old Lift' })).toBeOnTheScreen();
  });

  it.each([`/calibrate/${GONE}`, `/program/exercise/${GONE}`])('opens %s', async (address) => {
    await startAt(address, SCREENS);

    expect((await screen.findAllByText(/not found|isn.t|no exercise|couldn.t|can.t find/i)).length).toBeGreaterThan(0);
  });
});
