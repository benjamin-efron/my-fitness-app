import type { CoverageRow } from './coverage';
import type { MuscleGroup } from './tiers';

type Props = {
  visible: boolean;
  onClose: () => void;
  rows: CoverageRow[];
  onShowGroup: (muscleGroup: MuscleGroup) => void;
};

/** Not built yet: the tests for it come first. */
export function CoverageSheet(props: Props) {
  void props;
  return null;
}
