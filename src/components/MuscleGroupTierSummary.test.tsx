import { render, screen } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';

import { MuscleGroupTierSummary } from './MuscleGroupTierSummary';
import { MUSCLE_GROUPS } from '@/data/muscleGroupTiers';
import type { MuscleGroupTier } from '@/data/muscleGroupTiers';

function tier(
  overrides: Partial<MuscleGroupTier> & { muscleGroup: MuscleGroupTier['muscleGroup'] }
): MuscleGroupTier {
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

describe('MuscleGroupTierSummary', () => {
  it('renders one bar per muscle group for a full 12-group input', async () => {
    const tiers = MUSCLE_GROUPS.map((muscleGroup, index) =>
      tier({ muscleGroup, effectiveSets: index, fillFraction: index / 12 })
    );

    await render(<MuscleGroupTierSummary tiers={tiers} />);

    expect(screen.getAllByTestId(/^tier-bar-/)).toHaveLength(12);
  });

  it('renders a group with higher effective sets before a group with lower effective sets', async () => {
    const tiers = [
      tier({ muscleGroup: 'chest', effectiveSets: 3 }),
      tier({ muscleGroup: 'lats', effectiveSets: 10 }),
    ];

    await render(<MuscleGroupTierSummary tiers={tiers} />);

    const bars = screen.getAllByTestId(/^tier-bar-/);
    expect(bars.map((bar) => bar.props.testID)).toEqual(['tier-bar-lats', 'tier-bar-chest']);
  });

  it('breaks a tie on effective sets alphabetically by muscle group name', async () => {
    const tiers = [
      tier({ muscleGroup: 'triceps', effectiveSets: 5 }),
      tier({ muscleGroup: 'biceps', effectiveSets: 5 }),
    ];

    await render(<MuscleGroupTierSummary tiers={tiers} />);

    const bars = screen.getAllByTestId(/^tier-bar-/);
    expect(bars.map((bar) => bar.props.testID)).toEqual(['tier-bar-biceps', 'tier-bar-triceps']);
  });

  it('gives bars at different tiers visually distinct fill colors', async () => {
    const tiers = [
      tier({ muscleGroup: 'chest', currentTier: 1, effectiveSets: 1, threshold: 2, fillFraction: 0.5 }),
      tier({ muscleGroup: 'lats', currentTier: 5, effectiveSets: 12, threshold: 12, fillFraction: 1 }),
    ];

    await render(<MuscleGroupTierSummary tiers={tiers} />);

    const tier1Fill = StyleSheet.flatten(screen.getByTestId('tier-fill-chest').props.style);
    const tier5Fill = StyleSheet.flatten(screen.getByTestId('tier-fill-lats').props.style);

    expect(tier1Fill.backgroundColor).toBeDefined();
    expect(tier1Fill.backgroundColor).not.toBe(tier5Fill.backgroundColor);
  });

  it('sizes each bar fill to its fillFraction as a percentage width', async () => {
    const tiers = [tier({ muscleGroup: 'core', effectiveSets: 1.5, threshold: 2, fillFraction: 0.75 })];

    await render(<MuscleGroupTierSummary tiers={tiers} />);

    const fill = StyleSheet.flatten(screen.getByTestId('tier-fill-core').props.style);
    expect(fill.width).toBe('75%');
  });

  it('renders no numeric text for any bar', async () => {
    const tiers = [tier({ muscleGroup: 'core', effectiveSets: 1.5, threshold: 2, fillFraction: 0.75 })];

    await render(<MuscleGroupTierSummary tiers={tiers} />);

    expect(screen.queryByText('1.5')).not.toBeOnTheScreen();
    expect(screen.queryByText(/\d/)).not.toBeOnTheScreen();
  });

  it('renders a hatched extension only for the muscle group its proposed delta targets', async () => {
    const tiers = [
      tier({ muscleGroup: 'chest', currentTier: 2, direct: 3, indirect: 0, effectiveSets: 3, threshold: 4, fillFraction: 0.75 }),
      tier({ muscleGroup: 'lats', currentTier: 1, direct: 1, indirect: 0, effectiveSets: 1, threshold: 2, fillFraction: 0.5 }),
    ];

    await render(<MuscleGroupTierSummary tiers={tiers} proposedDeltas={{ chest: { direct: 0, indirect: 0.3 } }} />);

    expect(screen.getByTestId('tier-proposed-chest')).toBeOnTheScreen();
    expect(screen.queryByTestId('tier-proposed-lats')).not.toBeOnTheScreen();
  });

  it('renders no hatched extension for any bar when no proposedDeltas prop is given', async () => {
    const tiers = [tier({ muscleGroup: 'chest', currentTier: 2, direct: 3, indirect: 0, effectiveSets: 3, threshold: 4, fillFraction: 0.75 })];

    await render(<MuscleGroupTierSummary tiers={tiers} />);

    expect(screen.queryAllByTestId(/-proposed-/)).toHaveLength(0);
  });
});
