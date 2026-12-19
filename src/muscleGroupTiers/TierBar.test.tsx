import { render, screen } from '@testing-library/react-native';
import { processColor } from 'react-native';

import { TierBar } from './TierBar';
import { computeTierProgress } from './tiers';
import type { MuscleGroup, MuscleGroupTier } from './tiers';
import { tierColors } from '@/constants/theme';

function tier(muscleGroup: MuscleGroup, direct: number, indirect = 0): MuscleGroupTier {
  return { muscleGroup, direct, indirect, ...computeTierProgress(direct, indirect) };
}

/** The width of one part of each of the bar's five steps, or 0% where it isn't drawn. */
function widths(part: 'solid' | 'striped', muscleGroup: MuscleGroup) {
  return [1, 2, 3, 4, 5].map(
    (step) => screen.queryByTestId(`bar-${part}-${step}-${muscleGroup}`)?.props.style.width ?? '0%'
  );
}

/** The stripes' colors. SVG elements have no text, role or testID to find them by. */
function stripeColors() {
  return screen.container.queryAll((element) => element.type === 'RNSVGLine').map((line) => line.props.stroke.payload);
}

describe('TierBar', () => {
  it('fills a step for each tier reached, and part of the next', async () => {
    await render(
      <>
        <TierBar tier={tier('chest', 8)} testIDPrefix="bar" />
        <TierBar tier={tier('hamstrings', 3)} testIDPrefix="bar" />
      </>
    );

    expect(widths('solid', 'chest')).toEqual(['100%', '100%', '100%', '100%', '0%']);
    expect(widths('solid', 'hamstrings')).toEqual(['100%', '50%', '0%', '0%', '0%']);
    expect(screen.getByTestId('bar-solid-1-chest')).toHaveStyle({ backgroundColor: tierColors[4] });
    expect(screen.getByTestId('bar-solid-1-hamstrings')).toHaveStyle({ backgroundColor: tierColors[1] });
    expect(stripeColors()).toEqual([]);
  });

  it('shows progress before the first tier in gray', async () => {
    await render(<TierBar tier={tier('core', 1)} testIDPrefix="bar" />);

    expect(widths('solid', 'core')).toEqual(['50%', '0%', '0%', '0%', '0%']);
    expect(screen.getByTestId('bar-solid-1-core')).toHaveStyle({ backgroundColor: tierColors[0] });
  });

  it("stripes every step an exercise's sets cover, after the rest of the program, all in the color of the tier reached", async () => {
    await render(<TierBar tier={tier('chest', 8)} without={tier('chest', 2)} testIDPrefix="bar" />);

    expect(widths('solid', 'chest')).toEqual(['100%', '0%', '0%', '0%', '0%']);
    expect(widths('striped', 'chest')).toEqual(['0%', '100%', '100%', '100%', '0%']);
    expect(screen.getByTestId('bar-solid-1-chest')).toHaveStyle({ backgroundColor: tierColors[4] });
    expect(stripeColors()).toEqual([4, 4, 4].map(() => processColor(tierColors[4])));
  });

  it('splits a step that both the program and the exercise fill', async () => {
    await render(<TierBar tier={tier('chest', 4)} without={tier('chest', 3)} testIDPrefix="bar" />);

    expect(widths('solid', 'chest')).toEqual(['100%', '50%', '0%', '0%', '0%']);
    expect(widths('striped', 'chest')).toEqual(['0%', '50%', '0%', '0%', '0%']);
  });

  it("stripes sets that don't reach a tier in gray", async () => {
    await render(<TierBar tier={tier('calves', 1)} without={tier('calves', 0)} testIDPrefix="bar" />);

    expect(widths('striped', 'calves')).toEqual(['50%', '0%', '0%', '0%', '0%']);
    expect(stripeColors()).toEqual([processColor(tierColors[0])]);
  });

  it('has no stripes when the exercise adds nothing', async () => {
    await render(<TierBar tier={tier('chest', 3)} without={tier('chest', 3)} testIDPrefix="bar" />);

    expect(stripeColors()).toEqual([]);
  });
});
