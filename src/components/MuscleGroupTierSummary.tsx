import { StyleSheet, View } from 'react-native';

import { TierBar } from './TierBar';
import type { MuscleGroup, MuscleGroupTier, ProposedDelta } from '@/data/muscleGroupTiers';

type Props = {
  tiers: MuscleGroupTier[];
  /** Per-group not-yet-confirmed deltas (`spec.md` section 3, "Proposal overlay"), threaded through to each group's `TierBar`. Absent groups render with no hatched extension. */
  proposedDeltas?: Partial<Record<MuscleGroup, ProposedDelta>>;
};

/**
 * Default tier-visualization view from `spec.md` section 3 ("Summary
 * view") — every passed-in muscle group as one unlabeled bar, sorted
 * by effective sets descending (ties broken alphabetically) so the
 * groups needing the most attention read first. Fill width is
 * `fillFraction`; fill color marks `currentTier` via the tier-color
 * set in `src/constants/theme.ts`. Used by Program Overview and
 * Weekly Plan.
 */
export function MuscleGroupTierSummary({ tiers, proposedDeltas }: Props) {
  const sorted = [...tiers].sort((a, b) => {
    if (a.effectiveSets !== b.effectiveSets) {
      return b.effectiveSets - a.effectiveSets;
    }
    return a.muscleGroup.localeCompare(b.muscleGroup);
  });

  return (
    <View style={styles.container}>
      {sorted.map((tier) => (
        <TierBar
          key={tier.muscleGroup}
          tier={tier}
          testIDPrefix="tier"
          proposedDelta={proposedDeltas?.[tier.muscleGroup]}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    width: '100%',
    gap: 6,
  },
});
