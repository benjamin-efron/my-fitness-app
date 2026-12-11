import type { MuscleGroup } from './tiers';
import type { Exercise } from '@/data/exercises';

/** A calibrated exercise that works a muscle group. */
export type CoverageExercise = {
  exerciseId: string;
  name: string;
};

export type CoverageRow = {
  muscleGroup: MuscleGroup;
  /** True when at least one calibrated exercise works the group directly. */
  covered: boolean;
  direct: CoverageExercise[];
  indirect: CoverageExercise[];
};

/** Not built yet: the tests for it come first. */
export function coverageRows(calibratedIds: ReadonlySet<string>, exerciseDb: Exercise[]): CoverageRow[] {
  void calibratedIds;
  void exerciseDb;
  return [];
}
