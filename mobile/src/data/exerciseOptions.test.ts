import { getGymEquipmentOptions, getMuscleGroupOptions, getEquipmentOptions } from './exerciseOptions';
import type { Exercise } from './exercises';

const exercise = (overrides: Partial<Exercise>): Exercise => ({
  id: 'id',
  name: 'name',
  primaryMuscles: [],
  secondaryMuscles: [],
  equipment: [],
  ...overrides,
});

describe('getMuscleGroupOptions', () => {
  it('dedupes a value appearing as both a primary muscle on one entry and a secondary muscle on another', () => {
    const exercises = [
      exercise({ primaryMuscles: ['chest'], secondaryMuscles: ['triceps'] }),
      exercise({ primaryMuscles: ['back'], secondaryMuscles: ['chest'] }),
    ];

    const options = getMuscleGroupOptions(exercises);

    expect(options.filter((o) => o === 'chest')).toHaveLength(1);
    expect(options.sort()).toEqual(['back', 'chest', 'triceps'].sort());
  });

  it('returns an empty list when given an empty list', () => {
    expect(getMuscleGroupOptions([])).toEqual([]);
  });
});

describe('getEquipmentOptions', () => {
  it('dedupes an equipment value shared across multiple entries', () => {
    const exercises = [
      exercise({ equipment: ['barbell'] }),
      exercise({ equipment: ['barbell', 'bench'] }),
    ];

    const options = getEquipmentOptions(exercises);

    expect(options.filter((o) => o === 'barbell')).toHaveLength(1);
    expect(options.sort()).toEqual(['barbell', 'bench'].sort());
  });

  it('returns an empty list when given an empty list', () => {
    expect(getEquipmentOptions([])).toEqual([]);
  });
});

describe('option order', () => {
  it('lists muscle groups in MUSCLE_GROUPS order, with groups outside that list after them', () => {
    const exercises = [
      exercise({ primaryMuscles: ['calves', 'neck'], secondaryMuscles: ['biceps'] }),
      exercise({ primaryMuscles: ['quads'], secondaryMuscles: ['chest', 'calves'] }),
    ];

    expect(getMuscleGroupOptions(exercises)).toEqual(['chest', 'quads', 'biceps', 'calves', 'neck']);
  });

  it('lists equipment alphabetically by readable name, whatever order the data has it in', () => {
    const exercises = [
      exercise({ equipment: ['smith_machine', 'none'] }),
      exercise({ equipment: ['kettlebell', 'ez_bar', 'barbell'] }),
    ];

    expect(getEquipmentOptions(exercises)).toEqual(['barbell', 'ez_bar', 'kettlebell', 'none', 'smith_machine']);
  });
});

describe('getGymEquipmentOptions', () => {
  it('lists the equipment My Gym offers to tick: everything but what needs no gear, alphabetically by readable name', () => {
    const exercises = [
      exercise({ equipment: ['smith_machine'] }),
      exercise({ equipment: ['bodyweight'] }),
      exercise({ equipment: ['none'] }),
      exercise({ equipment: ['machine'] }),
      exercise({ equipment: ['ez_bar'] }),
      exercise({ equipment: ['dumbbell'] }),
      exercise({ equipment: ['barbell'] }),
    ];

    expect(getGymEquipmentOptions(exercises)).toEqual(['barbell', 'dumbbell', 'ez_bar', 'machine', 'smith_machine']);
  });
});
