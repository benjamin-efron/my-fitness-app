import { fireEvent, render, screen } from '@testing-library/react-native';

import { MuscleGroupTierDetail } from './MuscleGroupTierDetail';
import { displayName } from '@/data/displayNames';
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

async function selectGroup(muscleGroup: string) {
  await fireEvent.press(screen.getByRole('button', { name: `Select ${displayName(muscleGroup)}` }));
}

describe('MuscleGroupTierDetail', () => {
  it('narrows the rendered bars to just the selected group', async () => {
    const tiers = MUSCLE_GROUPS.map((muscleGroup) => tier({ muscleGroup }));

    await render(<MuscleGroupTierDetail tiers={tiers} />);
    await selectGroup('chest');

    expect(screen.getAllByTestId(/^detail-bar-/)).toHaveLength(1);
    expect(screen.getByTestId('detail-bar-chest')).toBeOnTheScreen();
  });

  it('shows exact effective sets and sets remaining to the next tier for a narrow selection', async () => {
    const tiers = [
      tier({ muscleGroup: 'core', currentTier: 3, effectiveSets: 5.5, threshold: 6 }),
    ];

    await render(<MuscleGroupTierDetail tiers={tiers} />);
    await selectGroup('core');

    expect(screen.getByText(/5\.5/)).toBeOnTheScreen();
    expect(screen.getByText(/0\.5/)).toBeOnTheScreen();
  });

  it('renders a selected tier-5 group without a remaining-to-next-tier value', async () => {
    const tiers = [
      tier({ muscleGroup: 'lats', currentTier: 5, effectiveSets: 12, threshold: 12 }),
    ];

    await render(<MuscleGroupTierDetail tiers={tiers} />);
    await selectGroup('lats');

    expect(screen.getByText(/12/)).toBeOnTheScreen();
    expect(screen.queryByText(/next tier/i)).not.toBeOnTheScreen();
  });

  it('hides the numeric detail once the selection is wider than the narrow cutoff', async () => {
    const tiers = MUSCLE_GROUPS.map((muscleGroup) => tier({ muscleGroup, effectiveSets: 1.5, threshold: 2 }));

    await render(<MuscleGroupTierDetail tiers={tiers} />);
    await selectGroup('chest');
    await selectGroup('lats');
    await selectGroup('core');
    await selectGroup('glutes');

    expect(screen.getAllByTestId(/^detail-bar-/)).toHaveLength(4);
    expect(screen.queryByText(/1\.5/)).not.toBeOnTheScreen();
  });

  it('renders a hatched extension only for a shown group whose proposed delta is given', async () => {
    const tiers = [
      tier({ muscleGroup: 'chest', currentTier: 2, direct: 3, indirect: 0, effectiveSets: 3, threshold: 4, fillFraction: 0.75 }),
      tier({ muscleGroup: 'lats', currentTier: 1, direct: 1, indirect: 0, effectiveSets: 1, threshold: 2, fillFraction: 0.5 }),
    ];

    await render(<MuscleGroupTierDetail tiers={tiers} proposedDeltas={{ chest: { direct: 0, indirect: 0.3 } }} />);
    await selectGroup('chest');
    await selectGroup('lats');

    expect(screen.getByTestId('detail-proposed-chest')).toBeOnTheScreen();
    expect(screen.queryByTestId('detail-proposed-lats')).not.toBeOnTheScreen();
  });

  it('renders no hatched extension for a shown group when no proposedDeltas prop is given', async () => {
    const tiers = [tier({ muscleGroup: 'chest', currentTier: 2, direct: 3, indirect: 0, effectiveSets: 3, threshold: 4, fillFraction: 0.75 })];

    await render(<MuscleGroupTierDetail tiers={tiers} />);
    await selectGroup('chest');

    expect(screen.queryAllByTestId(/-proposed-/)).toHaveLength(0);
  });

  it('shows readable muscle group names on the chips and on each shown bar', async () => {
    const tiers = MUSCLE_GROUPS.map((muscleGroup) => tier({ muscleGroup }));

    await render(<MuscleGroupTierDetail tiers={tiers} />);

    expect(screen.getByText('Upper back')).toBeOnTheScreen();
    expect(screen.queryByText('upper_back')).not.toBeOnTheScreen();

    await selectGroup('upper_back');

    // Once on the chip and once as the shown bar's label.
    expect(screen.getAllByText('Upper back')).toHaveLength(2);
  });
});
