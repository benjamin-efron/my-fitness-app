import { loadWarmupExercises } from './warmupExercises';

const EXPECTED_IDS = [
  'bodyweight_squats',
  'band_pull_aparts',
  'arm_circles',
  'hip_circles',
  'cat_cow',
  'shoulder_pass_throughs',
];

describe('loadWarmupExercises', () => {
  it('returns exactly six entries', () => {
    const warmupExercises = loadWarmupExercises();

    expect(warmupExercises).toHaveLength(6);
  });

  it('gives every entry a non-empty id, name, and instructions', () => {
    const warmupExercises = loadWarmupExercises();

    for (const warmupExercise of warmupExercises) {
      expect(typeof warmupExercise.id).toBe('string');
      expect(warmupExercise.id.length).toBeGreaterThan(0);
      expect(typeof warmupExercise.name).toBe('string');
      expect(warmupExercise.name.length).toBeGreaterThan(0);
      expect(typeof warmupExercise.instructions).toBe('string');
      expect(warmupExercise.instructions.length).toBeGreaterThan(0);
    }
  });

  it('includes all six seed ids from spec.md', () => {
    const warmupExercises = loadWarmupExercises();
    const ids = warmupExercises.map((warmupExercise) => warmupExercise.id);

    for (const expectedId of EXPECTED_IDS) {
      expect(ids).toContain(expectedId);
    }
  });
});
