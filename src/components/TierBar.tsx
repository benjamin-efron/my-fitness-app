import { StyleSheet, View } from 'react-native';
import Svg, { Defs, Line, Pattern, Rect } from 'react-native-svg';

import { colors, tierColors } from '@/constants/theme';
import { computeTierProgress } from '@/data/muscleGroupTiers';
import type { MuscleGroupTier, ProposedDelta } from '@/data/muscleGroupTiers';

type ProposedExtension = {
  /** Width of the hatched region, as a fraction of the full track (0-1), appended immediately after the current solid fill. */
  fraction: number;
  /** Tier color the hatch renders in — the destination tier when the delta crosses a boundary, so it reads as "this pushes you up a tier"; `tier.currentTier` otherwise. */
  colorTier: MuscleGroupTier['currentTier'];
};

/**
 * Derives the hatched extension's width and color from a confirmed `tier`
 * and a hypothetical `proposedDelta`, by running the delta through
 * `computeTierProgress` (`spec.md` section 3's "Tier calculation") against
 * `tier`'s own `direct`/`indirect` plus the delta — not a second
 * calculation mode. Returns `undefined` when the delta doesn't actually
 * grow the fill (e.g. an all-zero delta), so callers never render a
 * zero-width hatch.
 */
function computeProposedExtension(tier: MuscleGroupTier, proposedDelta: ProposedDelta): ProposedExtension | undefined {
  const hypothetical = computeTierProgress(tier.direct + proposedDelta.direct, tier.indirect + proposedDelta.indirect);
  const crossesTier = hypothetical.currentTier > tier.currentTier;

  // The bar's own capacity is `tier.currentTier`'s threshold (spec.md section
  // 3). A non-crossing delta fits on that same scale, so the extension is
  // just the fill-fraction gap between the two states. A crossing delta's
  // hypothetical fillFraction is measured against a different (larger)
  // threshold, so it isn't on the same scale as the confirmed bar — instead
  // the hatch simply completes the confirmed bar to full, reading as "this
  // fills up the rest of the current tier and pushes into the next one."
  const fraction = crossesTier ? 1 - tier.fillFraction : hypothetical.fillFraction - tier.fillFraction;

  if (fraction <= 0) {
    return undefined;
  }

  return { fraction, colorTier: crossesTier ? hypothetical.currentTier : tier.currentTier };
}

type Props = {
  tier: MuscleGroupTier;
  /** Distinguishes call sites' testIDs (e.g. `tier` vs `detail`) — see `MuscleGroupTierSummary`/`MuscleGroupTierDetail`. */
  testIDPrefix: string;
  /** Additional hypothetical sets not yet confirmed (`spec.md` section 3, "Proposal overlay") — renders as a dashed/hatched extension on top of the solid fill. */
  proposedDelta?: ProposedDelta;
};

/**
 * The track/fill bar shared by `MuscleGroupTierSummary` and
 * `MuscleGroupTierDetail` (`spec.md` section 3) — fill width is
 * `tier.fillFraction`, fill color marks `tier.currentTier` via
 * `tierColors`. Track uses `flexDirection: 'row'` so an optional
 * `proposedDelta` renders as a second, hatched segment immediately
 * after the solid fill, rather than needing absolute positioning to
 * line the two up.
 */
export function TierBar({ tier, testIDPrefix, proposedDelta }: Props) {
  const proposedExtension = proposedDelta && computeProposedExtension(tier, proposedDelta);
  const patternId = `${testIDPrefix}-hatch-${tier.muscleGroup}`;

  return (
    <View style={styles.track} testID={`${testIDPrefix}-bar-${tier.muscleGroup}`}>
      <View
        testID={`${testIDPrefix}-fill-${tier.muscleGroup}`}
        style={[
          styles.fill,
          {
            width: `${tier.fillFraction * 100}%`,
            backgroundColor: tierColors[tier.currentTier],
          },
        ]}
      />
      {proposedExtension && (
        <View
          testID={`${testIDPrefix}-proposed-${tier.muscleGroup}`}
          style={{ width: `${proposedExtension.fraction * 100}%`, height: '100%' }}
        >
          <Svg width="100%" height="100%">
            <Defs>
              {/*
                The Line itself is vertical (x1=x2). `patternTransform` rotates
                the whole 4x4 tile — not the Line — by 45deg before that tile
                repeats across the Rect below, so what tiles across the fill
                area is a diagonal hatch, without needing the Line's own
                coordinates to be diagonal.
              */}
              <Pattern id={patternId} patternUnits="userSpaceOnUse" width={4} height={4} patternTransform="rotate(45)">
                <Line x1={0} y1={0} x2={0} y2={4} stroke={tierColors[proposedExtension.colorTier]} strokeWidth={2} />
              </Pattern>
            </Defs>
            <Rect width="100%" height="100%" fill={`url(#${patternId})`} />
          </Svg>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  track: {
    width: '100%',
    height: 6,
    borderRadius: 3,
    backgroundColor: colors.filterChip.background,
    overflow: 'hidden',
    flexDirection: 'row',
  },
  fill: {
    height: '100%',
    borderRadius: 3,
  },
});
