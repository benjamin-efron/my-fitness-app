import { fireEvent, render, screen, within } from '@testing-library/react-native';

import { ExerciseList } from './ExerciseList';
import type { CalibrationResult } from '@/data/calibrationStorage';
import type { Exercise } from '@/data/exercises';

const exercises: Exercise[] = [
  {
    id: 'low-count',
    name: 'Low Count Exercise',
    primaryMuscles: ['chest'],
    secondaryMuscles: [],
    equipment: ['bodyweight'],
  },
  {
    id: 'high-count',
    name: 'High Count Exercise',
    primaryMuscles: ['chest', 'triceps'],
    secondaryMuscles: ['shoulders', 'biceps'],
    equipment: ['barbell'],
  },
];

const calibration: CalibrationResult = {
  exerciseId: 'high-count',
  repsCompleted: 12,
  weightUsed: 135,
  time: { kind: 'precise', seconds: 45 },
  effort: 4,
  notes: '',
  calibratedAt: '2026-01-01T00:00:00.000Z',
};

describe('ExerciseList', () => {
  it('renders a card for every exercise passed in, showing its equipment', async () => {
    await render(<ExerciseList exercises={exercises} calibrations={new Map()} onExercisePress={() => {}} />);

    expect(screen.getByText('Low Count Exercise')).toBeOnTheScreen();
    expect(screen.getByText('High Count Exercise')).toBeOnTheScreen();
    expect(screen.getByText('Bodyweight')).toBeOnTheScreen();
    expect(screen.getByText('Barbell')).toBeOnTheScreen();
  });

  it('renders full primary and secondary muscle lists for a card', async () => {
    await render(<ExerciseList exercises={exercises} calibrations={new Map()} onExercisePress={() => {}} />);

    const card = screen.getByTestId('exercise-card-high-count');

    expect(within(card).getByText('Chest, Triceps')).toBeOnTheScreen();
    expect(within(card).getByText('Shoulders, Biceps')).toBeOnTheScreen();
  });

  it('shows the last result only for calibrated exercises', async () => {
    await render(
      <ExerciseList
        exercises={exercises}
        calibrations={new Map([['high-count', calibration]])}
        onExercisePress={() => {}}
      />
    );

    expect(
      within(screen.getByTestId('exercise-card-high-count')).getByText('12 reps at 135 lbs 👍')
    ).toBeOnTheScreen();
    expect(
      within(screen.getByTestId('exercise-card-low-count')).queryByText(/reps/)
    ).not.toBeOnTheScreen();
  });

  it('calls onExercisePress with the tapped exercise when its card is pressed', async () => {
    const onExercisePress = jest.fn();
    await render(
      <ExerciseList exercises={exercises} calibrations={new Map()} onExercisePress={onExercisePress} />
    );

    await fireEvent.press(screen.getByTestId('exercise-card-high-count'));

    expect(onExercisePress).toHaveBeenCalledWith(exercises[1]);
    expect(onExercisePress).toHaveBeenCalledTimes(1);
  });

  it('renders cards in the order passed in', async () => {
    await render(<ExerciseList exercises={exercises} calibrations={new Map()} onExercisePress={() => {}} />);

    const cardIds = screen.getAllByTestId(/^exercise-card-/).map((card) => card.props.testID);

    expect(cardIds).toEqual(['exercise-card-low-count', 'exercise-card-high-count']);
  });

  it('renders every exercise beyond the default virtualization window when forced to a full initial render', async () => {
    const manyExercises: Exercise[] = Array.from({ length: 15 }, (_, index) => ({
      id: `exercise-${index}`,
      name: `Exercise ${index}`,
      primaryMuscles: ['chest'],
      secondaryMuscles: [],
      equipment: ['bodyweight'],
    }));

    await render(
      <ExerciseList
        exercises={manyExercises}
        calibrations={new Map()}
        onExercisePress={() => {}}
        initialNumToRender={manyExercises.length}
      />
    );

    // FlatList's default initialNumToRender is 10 — this list is 15
    // deep specifically so a naive/default virtualized render would
    // clip the tail. Asserting on the last item is what actually
    // exercises the "forced full render" setup below; asserting only
    // on early items would pass even without it.
    expect(screen.getByText('Exercise 14')).toBeOnTheScreen();
  });

  it('does not force every item to render up front without an explicit initialNumToRender override', async () => {
    const manyExercises: Exercise[] = Array.from({ length: 15 }, (_, index) => ({
      id: `exercise-${index}`,
      name: `Exercise ${index}`,
      primaryMuscles: ['chest'],
      secondaryMuscles: [],
      equipment: ['bodyweight'],
    }));

    await render(<ExerciseList exercises={manyExercises} calibrations={new Map()} onExercisePress={() => {}} />);

    // Confirms the previous test's full render is actually forced by
    // the override, not incidental — without it, FlatList's own
    // default window leaves the tail of a 15-item list unrendered.
    expect(screen.queryByText('Exercise 14')).not.toBeOnTheScreen();
  });
});
