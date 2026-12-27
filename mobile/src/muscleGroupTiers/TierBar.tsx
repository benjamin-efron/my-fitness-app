import { StyleSheet, View } from 'react-native';
import Animated from 'react-native-reanimated';
import type { CSSTransitionProperties } from 'react-native-reanimated';

import type { MuscleGroupTier } from './tiers';
import { colors, tierColors } from '@/constants/theme';

type Props = {
  tier: MuscleGroupTier;
  /** The same group without an exercise's sets. What those sets add to `tier` is drawn hollow. */
  without?: MuscleGroupTier;
  /**
   * Moves the bar to its new place when `tier` changes, instead of jumping.
   * Only for where the user is changing the sets and looking at the bar: elsewhere it
   * changes while another screen is in front, so moving would only distract.
   */
  animate?: boolean;
  /** Distinguishes call sites' testIDs (e.g. `group` vs `effect`). */
  testIDPrefix: string;
};

/** How thick the colored edge of a hollow part is. */
const EDGE = 2;

/** Long enough to follow, and short enough to stay calm and out of the way. */
const MOVE_MS = 250;

function percent(fraction: number) {
  return `${fraction * 100}%` as const;
}

/**
 * A muscle group's bar: a step for each of the five tiers, full up to the
 * tier reached and part full for the next, all in that tier's color.
 *
 * It's drawn with plain views and colors because those come out the same on an
 * iPhone as in a browser, where our pictures are taken. An SVG pattern looked
 * right in a browser, but was barely visible on an iPhone.
 */
export function TierBar({ tier, without, animate = false, testIDPrefix }: Props) {
  const color = tierColors[tier.currentTier];
  // The style is always the final one, so this only decides how the bar gets there.
  const motion: CSSTransitionProperties = {
    transitionProperty: ['width', 'backgroundColor'],
    transitionDuration: animate ? MOVE_MS : 0,
    transitionTimingFunction: 'ease-out',
  };

  return (
    <View style={styles.bar} testID={`${testIDPrefix}-bar-${tier.muscleGroup}`}>
      {tier.steps.map((full, index) => {
        const solid = without ? Math.min(full, without.steps[index]) : full;
        const added = full - solid;
        const step = `${index + 1}-${tier.muscleGroup}`;
        return (
          <View key={step} style={styles.step}>
            {/* Empty parts are drawn too, so they have a width to move from and to. */}
            <Animated.View
              testID={solid > 0 ? `${testIDPrefix}-solid-${step}` : undefined}
              style={[styles.part, { width: percent(solid), backgroundColor: color }, motion]}
            />
            {without && (
              <Animated.View
                testID={added > 0 ? `${testIDPrefix}-added-${step}` : undefined}
                style={[styles.part, { width: percent(added), backgroundColor: color }, motion]}
              >
                {/* No edge where it meets the solid part, so the two meet exactly where the share starts. */}
                <View style={[styles.middle, { left: solid > 0 ? 0 : EDGE }]} />
              </Animated.View>
            )}
          </View>
        );
      })}
    </View>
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
  part: {
    height: '100%',
  },
  middle: {
    position: 'absolute',
    top: EDGE,
    right: EDGE,
    bottom: EDGE,
    backgroundColor: colors.cardBackground,
  },
});
