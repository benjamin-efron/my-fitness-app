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

describe('WarmupSelector', () => {
  it('renders all six warmup exercises with their instructions', async () => {
    await render(<WarmupSelector />);

    for (const { name, instructions } of SEED_WARMUP_EXERCISES) {
      expect(screen.getByText(name)).toBeOnTheScreen();
      expect(screen.getByText(instructions)).toBeOnTheScreen();
    }
  });

  it('starts with every exercise unselected', async () => {
    await render(<WarmupSelector />);

    for (const { name } of SEED_WARMUP_EXERCISES) {
      expect(screen.getByLabelText(name).props.value).toBe(false);
    }
  });

  it('reports the toggled exercise as selected via onSelectionChange', async () => {
    const onSelectionChange = jest.fn();
    await render(<WarmupSelector onSelectionChange={onSelectionChange} />);

    await fireEvent(screen.getByLabelText('Cat-Cow'), 'valueChange', true);

    expect(screen.getByLabelText('Cat-Cow').props.value).toBe(true);
    expect(onSelectionChange).toHaveBeenLastCalledWith(['cat_cow']);
  });

  it('removes an exercise from the tracked selection when toggled back off', async () => {
    const onSelectionChange = jest.fn();
    await render(<WarmupSelector onSelectionChange={onSelectionChange} />);

    const catCowSwitch = screen.getByLabelText('Cat-Cow');
    await fireEvent(catCowSwitch, 'valueChange', true);
    await fireEvent(catCowSwitch, 'valueChange', false);

    expect(screen.getByLabelText('Cat-Cow').props.value).toBe(false);
    expect(onSelectionChange).toHaveBeenLastCalledWith([]);
  });

  it('tracks multiple independent selections at once', async () => {
    const onSelectionChange = jest.fn();
    await render(<WarmupSelector onSelectionChange={onSelectionChange} />);

    await fireEvent(screen.getByLabelText('Cat-Cow'), 'valueChange', true);
    await fireEvent(screen.getByLabelText('Arm Circles'), 'valueChange', true);

    expect(onSelectionChange).toHaveBeenLastCalledWith(['cat_cow', 'arm_circles']);
    expect(screen.getByLabelText('Bodyweight Squats').props.value).toBe(false);
  });
});
