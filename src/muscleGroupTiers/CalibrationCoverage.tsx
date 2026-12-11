import type { MuscleGroup } from './tiers';
import type { Exercise } from '@/data/exercises';

type Props = {
  calibratedIds: ReadonlySet<string>;
  exercises: Exercise[];
  onShowGroup: (muscleGroup: MuscleGroup) => void;
};

/** Not built yet: the tests for it come first. */
export function CalibrationCoverage(props: Props) {
  void props;
  return null;
}
