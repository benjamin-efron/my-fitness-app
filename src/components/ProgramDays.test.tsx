import { fireEvent, render, screen } from '@testing-library/react-native';

import { ProgramDays } from './ProgramDays';
import type { Program } from '@/data/programStorage';

jest.mock('@/data/calibrationStorage', () => ({ getCalibrations: async () => new Map() }));

const squat = { id: 'squat', name: 'Squat', primaryMuscles: ['quads'], secondaryMuscles: [], equipment: [] };

// What the rest of the tab does is covered by `src/app/program/index.test.tsx`.
describe('ProgramDays', () => {
  it('counts taps that come before the screen is drawn again', async () => {
    const drawn: Program = {
      exercises: [{ exerciseId: 'squat', weeklySets: 2, reps: null, weight: null, restSeconds: 90 }],
      days: [{ exercises: [{ exerciseId: 'squat', sets: 4 }] }],
      warmupExerciseIds: [],
      updatedAt: '',
    };
    let latest = drawn;
    const change = (update: (current: Program) => Program) => (latest = update(latest));
    // The screen keeps showing `drawn`, as if it hadn't caught up yet.
    await render(<ProgramDays program={drawn} exercises={[squat]} change={change} selected={0} onSelect={jest.fn()} />);

    const more = screen.getByRole('button', { name: 'One more set of Squat on Day 1' });
    await fireEvent.press(more);
    await fireEvent.press(more);
    expect(latest.days).toEqual([{ exercises: [{ exerciseId: 'squat', sets: 6 }] }]);

    await fireEvent.press(screen.getByRole('button', { name: "Make Squat's weekly target 4" }));
    expect(latest.exercises[0].weeklySets).toBe(6);
  });
});
