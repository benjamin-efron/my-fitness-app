import { useState } from 'react';
import { fireEvent, render, screen } from '@testing-library/react-native';

import { WarmupSelector } from './WarmupSelector';

const SEED_WARMUP_EXERCISES = [
  { name: 'Bodyweight Squats', instructions: '10-15 reps, ~30 seconds' },
  { name: 'Band Pull-Aparts', instructions: '15 reps, ~20 seconds' },
  { name: 'Arm Circles', instructions: '10 each direction, ~20 seconds' },
  { name: 'Hip Circles / Leg Swings', instructions: '10 per side, ~30 seconds' },
  { name: 'Cat-Cow', instructions: '8-10 reps, ~30 seconds' },
  { name: 'Shoulder Pass-Throughs', instructions: '10 reps, ~20 seconds' },
];

/** Holds the selection the way the warmup screen does, so toggles show on the switches. */
function ControlledSelector({
  initial = [],
  onSelectionChange,
}: {
  initial?: string[];
  onSelectionChange?: (ids: string[]) => void;
}) {
  const [selectedIds, setSelectedIds] = useState(initial);
  return (
    <WarmupSelector
      selectedIds={selectedIds}
      onSelectionChange={(ids) => {
        setSelectedIds(ids);
        onSelectionChange?.(ids);
      }}
    />
  );
}

describe('WarmupSelector', () => {
  it('renders all six warmup exercises with their instructions', async () => {
    await render(<ControlledSelector />);

    for (const { name, instructions } of SEED_WARMUP_EXERCISES) {
      expect(screen.getByText(name)).toBeOnTheScreen();
      expect(screen.getByText(instructions)).toBeOnTheScreen();
    }
  });

  it('starts with every exercise unselected when nothing is selected', async () => {
    await render(<ControlledSelector />);

    for (const { name } of SEED_WARMUP_EXERCISES) {
      expect(screen.getByLabelText(name).props.value).toBe(false);
    }
  });

  it('shows the selection it is given as switched on', async () => {
    await render(<ControlledSelector initial={['hip_circles']} />);

    expect(screen.getByLabelText('Hip Circles / Leg Swings').props.value).toBe(true);
    expect(screen.getByLabelText('Cat-Cow').props.value).toBe(false);
  });

  it('reports the toggled exercise as selected via onSelectionChange', async () => {
    const onSelectionChange = jest.fn();
    await render(<ControlledSelector onSelectionChange={onSelectionChange} />);

    await fireEvent(screen.getByLabelText('Cat-Cow'), 'valueChange', true);

    expect(screen.getByLabelText('Cat-Cow').props.value).toBe(true);
    expect(onSelectionChange).toHaveBeenLastCalledWith(['cat_cow']);
  });

  it('removes an exercise from the selection when toggled back off', async () => {
    const onSelectionChange = jest.fn();
    await render(<ControlledSelector onSelectionChange={onSelectionChange} />);

    await fireEvent(screen.getByLabelText('Cat-Cow'), 'valueChange', true);
    await fireEvent(screen.getByLabelText('Cat-Cow'), 'valueChange', false);

    expect(screen.getByLabelText('Cat-Cow').props.value).toBe(false);
    expect(onSelectionChange).toHaveBeenLastCalledWith([]);
  });

  it('tracks multiple independent selections at once', async () => {
    const onSelectionChange = jest.fn();
    await render(<ControlledSelector onSelectionChange={onSelectionChange} />);

    await fireEvent(screen.getByLabelText('Cat-Cow'), 'valueChange', true);
    await fireEvent(screen.getByLabelText('Arm Circles'), 'valueChange', true);

    expect(onSelectionChange).toHaveBeenLastCalledWith(['cat_cow', 'arm_circles']);
    expect(screen.getByLabelText('Bodyweight Squats').props.value).toBe(false);
  });

  it('only reports a change and leaves the selection to its parent', async () => {
    const onSelectionChange = jest.fn();
    await render(<WarmupSelector selectedIds={[]} onSelectionChange={onSelectionChange} />);

    await fireEvent(screen.getByLabelText('Cat-Cow'), 'valueChange', true);

    expect(onSelectionChange).toHaveBeenLastCalledWith(['cat_cow']);
    // The parent didn't update selectedIds, so the switch stays off.
    expect(screen.getByLabelText('Cat-Cow').props.value).toBe(false);
  });
});
