import { render, screen } from '@testing-library/react-native';

import { FinishedWorkoutExercises } from './FinishedWorkoutExercises';
import type { LoggedExercise } from '@/data/workout';

function exercise(name: string, sets: LoggedExercise['sets']): LoggedExercise {
  return { exerciseId: name, name, plannedSets: 2, plannedReps: 10, plannedWeight: 100, sets };
}

describe('FinishedWorkoutExercises', () => {
  it('shows every logged set with its reps and weight, and an exercise with none as skipped', async () => {
    await render(
      <FinishedWorkoutExercises
        exercises={[
          exercise('Bench Press', [
            { reps: 9, weight: 135 },
            { reps: 8, weight: 140 },
          ]),
          exercise('Pull-Up', [{ reps: 7, weight: null }]),
          exercise('Squat', []),
        ]}
      />
    );

    expect(screen.getAllByText(/./).map((text) => text.props.children)).toEqual([
      'Bench Press',
      '9 × 135 lbs',
      '8 × 140 lbs',
      'Pull-Up',
      '7 reps',
      'Squat',
      'Skipped',
    ]);
  });
});
