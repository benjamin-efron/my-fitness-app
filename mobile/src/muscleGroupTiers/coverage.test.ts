import { coverageRows } from './coverage';
import { MUSCLE_GROUPS } from './tiers';
import type { Exercise } from '@/data/exercises';

function exercise(id: string, primaryMuscles: string[], secondaryMuscles: string[] = []): Exercise {
  return { id, name: id, primaryMuscles, secondaryMuscles, equipment: [] };
}

const benchPress = exercise('bench', ['chest'], ['triceps', 'shoulders']);
const pullUp = exercise('pull-up', ['lats'], ['chest']);

describe('coverageRows', () => {
  it('has every muscle group in the same order, at 0 with nothing calibrated', () => {
    expect(coverageRows([])).toEqual(MUSCLE_GROUPS.map((muscleGroup) => ({ muscleGroup, direct: 0, indirect: 0 })));
  });

  it('counts direct and indirect exercises apart', () => {
    const rows = coverageRows([benchPress, pullUp]);

    expect(rows.find((row) => row.muscleGroup === 'chest')).toMatchObject({ direct: 1, indirect: 1 });
    expect(rows.find((row) => row.muscleGroup === 'lats')).toMatchObject({ direct: 1, indirect: 0 });
    expect(rows.find((row) => row.muscleGroup === 'triceps')).toMatchObject({ direct: 0, indirect: 1 });
    expect(rows.find((row) => row.muscleGroup === 'calves')).toMatchObject({ direct: 0, indirect: 0 });
  });

  it('counts an exercise once, as direct, when it lists a group as both', () => {
    const rows = coverageRows([exercise('odd', ['chest'], ['chest'])]);

    expect(rows.find((row) => row.muscleGroup === 'chest')).toMatchObject({ direct: 1, indirect: 0 });
  });
});
