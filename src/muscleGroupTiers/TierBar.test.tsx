import { render, screen } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';
import type { TestInstance } from 'test-renderer';

import { TierBar } from './TierBar';
import { computeTierProgress } from './tiers';
import type { MuscleGroup, MuscleGroupTier } from './tiers';
import { colors, tierColors } from '@/constants/theme';
import { barMotion, MOVES, STAYS_STILL } from '@/testing/barMotion';

function tier(muscleGroup: MuscleGroup, direct: number, indirect = 0): MuscleGroupTier {
  return { muscleGroup, direct, indirect, ...computeTierProgress(direct, indirect) };
}

/** How one part of a step is drawn, or undefined where there's no such part. */
function partStyle(part: 'solid' | 'added', step: number, muscleGroup: MuscleGroup) {
  return StyleSheet.flatten(screen.queryByTestId(`bar-${part}-${step}-${muscleGroup}`)?.props.style);
}

/** The width of one part of each of the bar's five steps, or 0% where there's no such part. */
function widths(part: 'solid' | 'added', muscleGroup: MuscleGroup) {
  return [1, 2, 3, 4, 5].map((step) => partStyle(part, step, muscleGroup)?.width ?? '0%');
}

/** Checks that a step's added part is hollow, with its middle starting `left` points in. */
function expectHollow(step: number, muscleGroup: MuscleGroup, color: string, left: number) {
  expect(partStyle('added', step, muscleGroup)).toMatchObject({ backgroundColor: color });
  expect(screen.getByTestId(`bar-added-${step}-${muscleGroup}`).children).toHaveLength(1);
  const [middle] = screen.getByTestId(`bar-added-${step}-${muscleGroup}`).children;
  expect(middle).toHaveStyle({
    position: 'absolute',
    backgroundColor: colors.cardBackground,
    top: 2,
    right: 2,
    bottom: 2,
    left,
  });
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
    expect(widths('added', 'chest')).toEqual(['0%', '0%', '0%', '0%', '0%']);
  });

  it('shows progress before the first tier in gray', async () => {
    await render(<TierBar tier={tier('core', 1)} testIDPrefix="bar" />);

    expect(widths('solid', 'core')).toEqual(['50%', '0%', '0%', '0%', '0%']);
    expect(screen.getByTestId('bar-solid-1-core')).toHaveStyle({ backgroundColor: tierColors[0] });
  });

  it('draws what an exercise adds hollow, in the color of the tier reached', async () => {
    await render(<TierBar tier={tier('chest', 8)} without={tier('chest', 2)} testIDPrefix="bar" />);

    expect(widths('solid', 'chest')).toEqual(['100%', '0%', '0%', '0%', '0%']);
    expect(widths('added', 'chest')).toEqual(['0%', '100%', '100%', '100%', '0%']);
    expect(screen.getByTestId('bar-solid-1-chest')).toHaveStyle({ backgroundColor: tierColors[4] });
    [2, 3, 4].forEach((step) => expectHollow(step, 'chest', tierColors[4], 2));
  });

  it('starts the hollow part right where the solid part ends', async () => {
    await render(<TierBar tier={tier('chest', 4)} without={tier('chest', 3)} testIDPrefix="bar" />);

    expect(widths('solid', 'chest')).toEqual(['100%', '50%', '0%', '0%', '0%']);
    expect(widths('added', 'chest')).toEqual(['0%', '50%', '0%', '0%', '0%']);
    expectHollow(2, 'chest', tierColors[2], 0);
  });

  it("shows sets that don't reach a tier in gray", async () => {
    await render(<TierBar tier={tier('calves', 1)} without={tier('calves', 0)} testIDPrefix="bar" />);

    expect(widths('added', 'calves')).toEqual(['50%', '0%', '0%', '0%', '0%']);
    expectHollow(1, 'calves', tierColors[0], 2);
  });

  it('shows the smallest share there is', async () => {
    await render(<TierBar tier={tier('chest', 8, 1)} without={tier('chest', 8)} testIDPrefix="bar" />);

    expect(widths('added', 'chest')).toEqual(['0%', '0%', '0%', '0%', '12.5%']);
    expectHollow(5, 'chest', tierColors[4], 2);
  });

  it('adds nothing when the exercise adds nothing', async () => {
    await render(<TierBar tier={tier('chest', 3)} without={tier('chest', 3)} testIDPrefix="bar" />);

    expect(widths('solid', 'chest')).toEqual(['100%', '50%', '0%', '0%', '0%']);
    expect(screen.queryByTestId(/^bar-added-/)).not.toBeOnTheScreen();
  });

  it('moves only when asked to', async () => {
    await render(
      <>
        <TierBar tier={tier('chest', 4)} without={tier('chest', 3)} testIDPrefix="bar" animate />
        <TierBar tier={tier('calves', 4)} without={tier('calves', 3)} testIDPrefix="bar" />
      </>
    );

    expect(barMotion(/^bar-(solid|added)-\d-chest$/)).toEqual([MOVES, MOVES, MOVES]);
    expect(barMotion(/^bar-(solid|added)-\d-calves$/)).toEqual([STAYS_STILL, STAYS_STILL, STAYS_STILL]);
  });

  it('keeps the same parts as the sets change', async () => {
    const bar = (sets: number) => (
      <TierBar tier={tier('chest', sets)} without={tier('chest', 2)} testIDPrefix="bar" animate />
    );
    // A part that's added or removed has nothing to move from or to.
    const parts = () => screen.getByTestId('bar-bar-chest').children.map((step) => (step as TestInstance).children);
    await render(bar(3));
    const before = parts();
    expect(before.map((step) => step.length)).toEqual([2, 2, 2, 2, 2]);
    expect(widths('added', 'chest')).toEqual(['0%', '50%', '0%', '0%', '0%']);
    expect(partStyle('added', 2, 'chest')).toMatchObject({ backgroundColor: tierColors[1] });

    await screen.rerender(bar(4));
    expect(widths('solid', 'chest')).toEqual(['100%', '0%', '0%', '0%', '0%']);
    expect(widths('added', 'chest')).toEqual(['0%', '100%', '0%', '0%', '0%']);
    expect(partStyle('solid', 1, 'chest')).toMatchObject({ backgroundColor: tierColors[2] });
    expect(partStyle('added', 2, 'chest')).toMatchObject({ backgroundColor: tierColors[2] });

    await screen.rerender(bar(2));
    expect(widths('solid', 'chest')).toEqual(['100%', '0%', '0%', '0%', '0%']);
    expect(widths('added', 'chest')).toEqual(['0%', '0%', '0%', '0%', '0%']);
    expect(partStyle('solid', 1, 'chest')).toMatchObject({ backgroundColor: tierColors[1] });
    parts().forEach((step, index) => step.forEach((part, place) => expect(part).toBe(before[index][place])));
  });
});
