import { getCalibrations } from '@/data/calibrationStorage';
import { getGym } from '@/data/gymStorage';
import { getProgram } from '@/data/programStorage';
import { getCurrentWorkout, getFinishedWorkouts } from '@/data/workoutStorage';

import { saveData } from './savedData';
import type { SavedData } from './savedData';

const plan = { exerciseId: 'bench', name: 'Bench Press', plannedSets: 1, plannedReps: 10, plannedWeight: 135 };

const data: Required<SavedData> = {
  gym: { equipment: ['barbell', 'cable'], updatedAt: '2026-01-01T00:00:00.000Z' },
  calibrations: [
    {
      exerciseId: 'bench',
      repsCompleted: 12,
      weightUsed: 135,
      time: { kind: 'precise', seconds: 40 },
      effort: 4,
      notes: 'Felt strong',
      calibratedAt: '2026-01-02T00:00:00.000Z',
    },
  ],
  program: {
    exercises: [{ exerciseId: 'bench', weeklySets: 6, reps: 10, weight: 135, restSeconds: 90 }],
    days: [{ exercises: [{ exerciseId: 'bench', sets: 3 }] }],
    warmupExerciseIds: ['arm_circles'],
    updatedAt: '2026-01-03T00:00:00.000Z',
  },
  currentWorkout: {
    dayNumber: 1,
    startedAt: '2026-01-06T10:00:00.000Z',
    exercises: [{ ...plan, sets: [{ reps: 10, weight: 135, done: false }] }],
  },
  workouts: [
    {
      dayNumber: 1,
      startedAt: '2026-01-04T10:00:00.000Z',
      finishedAt: '2026-01-04T11:00:00.000Z',
      exercises: [{ ...plan, sets: [{ reps: 9, weight: 140 }] }],
    },
  ],
};

it('saves one of everything as given, dates included', async () => {
  await saveData(data);

  expect(await getGym()).toEqual(data.gym);
  expect([...(await getCalibrations(['bench'])).values()]).toEqual(data.calibrations);
  expect(await getProgram()).toEqual(data.program);
  expect(await getCurrentWorkout()).toEqual(data.currentWorkout);
  expect(await getFinishedWorkouts()).toEqual(data.workouts);
});
