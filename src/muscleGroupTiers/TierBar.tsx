import { StyleSheet, View } from 'react-native';
import Svg, { Defs, Line, Pattern, Rect } from 'react-native-svg';

import type { MuscleGroupTier } from './tiers';
import { colors, tierColors } from '@/constants/theme';

type Props = {
  tier: MuscleGroupTier;
  /** The same group without an exercise's sets. What those sets add to `tier` is striped. */
  without?: MuscleGroupTier;
  /** Distinguishes call sites' testIDs (e.g. `group` vs `effect`). */
  testIDPrefix: string;
};

function percent(fraction: number) {
  return `${fraction * 100}%` as const;
}

/**
 * A muscle group's bar: a step for each of the five tiers, full up to the
 * tier reached and part full for the next, all in that tier's color.
 */
export function TierBar({ tier, without, testIDPrefix }: Props) {
  const color = tierColors[tier.currentTier];

  return (
    <View style={styles.bar} testID={`${testIDPrefix}-bar-${tier.muscleGroup}`}>
      {tier.steps.map((full, index) => {
        const solid = without ? Math.min(full, without.steps[index]) : full;
        const striped = full - solid;
        const step = `${index + 1}-${tier.muscleGroup}`;
        return (
          <View key={step} style={styles.step}>
            {solid > 0 && (
              <View
                testID={`${testIDPrefix}-solid-${step}`}
                style={{ width: percent(solid), height: '100%', backgroundColor: color }}
              />
            )}
            {striped > 0 && (
              <View testID={`${testIDPrefix}-striped-${step}`} style={{ width: percent(striped), height: '100%' }}>
                <Stripes id={`${testIDPrefix}-stripes-${step}`} color={color} />
              </View>
            )}
          </View>
        );
      })}
    </View>
  );
}

function Stripes({ id, color }: { id: string; color: string }) {
  return (
    <Svg width="100%" height="100%">
      <Defs>
        {/* The line is vertical. Turning the whole tile by 45 degrees is what makes the stripes diagonal. */}
        <Pattern id={id} patternUnits="userSpaceOnUse" width={4} height={4} patternTransform="rotate(45)">
          <Line x1={0} y1={0} x2={0} y2={4} stroke={color} strokeWidth={2} />
        </Pattern>
      </Defs>
      <Rect width="100%" height="100%" fill={`url(#${id})`} />
    </Svg>
  );
}

const styles = StyleSheet.create({
  bar: {
    width: '100%',
    flexDirection: 'row',
    gap: 3,
  },
  step: {
    flex: 1,
    height: 8,
    borderRadius: 3,
    backgroundColor: colors.filterChip.background,
    overflow: 'hidden',
    flexDirection: 'row',
  },
});
