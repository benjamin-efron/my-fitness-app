import { render, screen } from '@testing-library/react-native';
import { processColor, StyleSheet } from 'react-native';

import { TierBar } from './TierBar';
import { tierColors } from '@/constants/theme';
import type { MuscleGroupTier } from '@/data/muscleGroupTiers';

function tier(overrides: Partial<MuscleGroupTier> & { muscleGroup: MuscleGroupTier['muscleGroup'] }): MuscleGroupTier {
  return {
    direct: 0,
    indirect: 0,
    currentTier: 1,
    effectiveSets: 0,
    threshold: 2,
    fillFraction: 0,
    ...overrides,
  };
}

/** Finds rendered SVG elements by native type, since they have no text, role or testID to query by. */
function svgElements(type: 'RNSVGPattern' | 'RNSVGLine') {
  return screen.container.queryAll((element) => element.type === type);
}

describe('TierBar', () => {
  it('sizes the fill to fillFraction and colors it by currentTier', async () => {
    await render(<TierBar tier={tier({ muscleGroup: 'core', currentTier: 3, fillFraction: 0.5 })} testIDPrefix="tier" />);

    const fill = StyleSheet.flatten(screen.getByTestId('tier-fill-core').props.style);
    expect(fill.width).toBe('50%');
    expect(fill.backgroundColor).toBe(tierColors[3]);
  });

  it('renders no svg pattern element when no proposed extension is given', async () => {
    await render(<TierBar tier={tier({ muscleGroup: 'core' })} testIDPrefix="tier" />);

    expect(svgElements('RNSVGPattern')).toHaveLength(0);
  });

  it('renders a distinct hatched pattern element when a proposed delta is given', async () => {
    await render(
      <TierBar
        tier={tier({ muscleGroup: 'core', currentTier: 2, direct: 3, indirect: 0, effectiveSets: 3, threshold: 4, fillFraction: 0.75 })}
        testIDPrefix="tier"
        proposedDelta={{ direct: 0, indirect: 0.3 }}
      />
    );

    expect(svgElements('RNSVGPattern')).toHaveLength(1);
  });

  it('renders no hatched pattern element when the proposed delta does not increase the fill', async () => {
    await render(
      <TierBar
        tier={tier({ muscleGroup: 'core', currentTier: 2, direct: 3, indirect: 0, effectiveSets: 3, threshold: 4, fillFraction: 0.75 })}
        testIDPrefix="tier"
        proposedDelta={{ direct: 0, indirect: 0 }}
      />
    );

    expect(svgElements('RNSVGPattern')).toHaveLength(0);
  });

  it('hatches in the current tier color when the proposed delta does not cross a tier boundary', async () => {
    await render(
      <TierBar
        tier={tier({ muscleGroup: 'core', currentTier: 2, direct: 3, indirect: 0, effectiveSets: 3, threshold: 4, fillFraction: 0.75 })}
        testIDPrefix="tier"
        // Hypothetical (3, 0.3) stays in tier 2 (effective 3.3 < tier 2's threshold of 4).
        proposedDelta={{ direct: 0, indirect: 0.3 }}
      />
    );

    const [line] = svgElements('RNSVGLine');
    expect(line.props.stroke.payload).toBe(processColor(tierColors[2]));
  });

  it('hatches in the destination tier color when the proposed delta crosses a tier boundary', async () => {
    await render(
      <TierBar
        tier={tier({ muscleGroup: 'core', currentTier: 2, direct: 3, indirect: 0, effectiveSets: 3, threshold: 4, fillFraction: 0.75 })}
        testIDPrefix="tier"
        // Hypothetical (3, 1) clears tier 2's threshold of 4 (effective 4) and
        // advances into tier 3 (effective 3.75 falls short of tier 3's own 6).
        proposedDelta={{ direct: 0, indirect: 1 }}
      />
    );

    const [line] = svgElements('RNSVGLine');
    expect(line.props.stroke.payload).toBe(processColor(tierColors[3]));
  });
});
