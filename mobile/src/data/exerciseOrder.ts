import type { Exercise } from './exercises';

function totalMuscleCount(exercise: Exercise): number {
  return exercise.primaryMuscles.length + exercise.secondaryMuscles.length;
}

/**
 * Total muscle groups worked (primary + secondary), most first: the
 * order Calibration lists exercises in.
 * `Array.prototype.sort` is stable, so equal totals keep their
 * database order.
 */
export function sortByMuscleCountDesc(exercises: Exercise[]): Exercise[] {
  return [...exercises].sort((a, b) => totalMuscleCount(b) - totalMuscleCount(a));
}
