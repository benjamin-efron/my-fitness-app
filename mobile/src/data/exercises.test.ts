import { MUSCLE_GROUPS } from '@/muscleGroupTiers';

import { loadExercises } from './exercises';

const exercises = loadExercises();

function named(name: string) {
  const exercise = exercises.find((candidate) => candidate.name === name);
  if (!exercise) {
    throw new Error(`There's no exercise named ${name}`);
  }
  return { direct: [...exercise.primaryMuscles].sort(), indirect: [...exercise.secondaryMuscles].sort() };
}

function repeated(values: string[]): string[] {
  return values.filter((value, index) => values.indexOf(value) !== index);
}

describe('the exercise list', () => {
  it('gives every exercise an id, a name and equipment', () => {
    expect(exercises.length).toBeGreaterThan(0);
    expect(exercises.filter(({ id, name, equipment }) => !id || !name.trim() || equipment.length === 0)).toEqual([]);
  });

  it('never repeats an id or a name', () => {
    expect(repeated(exercises.map(({ id }) => id))).toEqual([]);
    expect(repeated(exercises.map(({ name }) => name.toLowerCase()))).toEqual([]);
  });

  it('has every exercise work at least one muscle group', () => {
    const none = exercises.filter(
      ({ primaryMuscles, secondaryMuscles }) => primaryMuscles.length + secondaryMuscles.length === 0
    );

    expect(none).toEqual([]);
  });

  it('only uses the muscle groups the app has', () => {
    const used = new Set(exercises.flatMap((exercise) => [...exercise.primaryMuscles, ...exercise.secondaryMuscles]));

    expect([...used].sort()).toEqual([...MUSCLE_GROUPS].sort());
  });

  it('never has an exercise work a group twice', () => {
    const twice = exercises.filter(
      ({ primaryMuscles, secondaryMuscles }) => repeated([...primaryMuscles, ...secondaryMuscles]).length > 0
    );

    expect(twice).toEqual([]);
  });

  it.each(MUSCLE_GROUPS)('has at least 10 exercises that work %s directly', (group) => {
    const direct = exercises.filter(({ primaryMuscles }) => primaryMuscles.includes(group));

    expect(direct.length).toBeGreaterThanOrEqual(10);
  });

  it('has squats work quads and glutes directly', () => {
    expect(named('Barbell Back Squat')).toEqual({ direct: ['glutes', 'quads'], indirect: ['core', 'hamstrings'] });
  });

  it('only has nothing worked directly for back extensions, since the lower back has no group', () => {
    const noneDirect = exercises.filter(({ primaryMuscles }) => primaryMuscles.length === 0).map(({ name }) => name);

    expect(noneDirect.sort()).toEqual(['Back Extension', 'Machine Back Extension']);
  });

  it.each([
    ['Pull-Up', 'bodyweight'],
    ['Inverted Row', 'bodyweight'],
    ['Landmine Press', 'landmine'],
    ['Leg Press', 'machine'],
    ['Ring Row', 'suspension'],
    ['Barbell Bench Press', 'barbell'],
  ])('has %s need %s', (name, equipment) => {
    expect(exercises.find((exercise) => exercise.name === name)?.equipment).toEqual([equipment]);
  });

  it('counts the lower back as indirect core work, not upper back', () => {
    expect(named('Barbell Deadlift')).toEqual({
      direct: ['glutes', 'hamstrings'],
      indirect: ['core', 'quads', 'upper_back'],
    });
    expect(named('Back Extension')).toEqual({ direct: [], indirect: ['core', 'glutes', 'hamstrings'] });
  });
});
