import { useState } from 'react';
import { fireEvent, render, screen, within } from '@testing-library/react-native';

import { ExerciseFilterControls } from './ExerciseFilterControls';
import { EMPTY_FILTERS } from '@/data/exerciseFilters';
import type { ExerciseFilters } from '@/data/exerciseFilters';
import type { Exercise } from '@/data/exercises';

// Muscles and equipment deliberately appear here out of both the
// `MUSCLE_GROUPS` order and alphabetical order, so the option-order tests
// can only pass if the controls put them in order themselves.
const exercises: Exercise[] = [
  {
    id: 'curl',
    name: 'Curl',
    primaryMuscles: ['biceps'],
    secondaryMuscles: ['forearms'],
    equipment: ['smith_machine', 'dumbbell'],
  },
  {
    id: 'row',
    name: 'Row',
    primaryMuscles: ['lats', 'upper_back'],
    secondaryMuscles: ['biceps'],
    equipment: ['cable'],
  },
  {
    id: 'press',
    name: 'Press',
    primaryMuscles: ['chest'],
    secondaryMuscles: ['triceps', 'neck'],
    equipment: ['barbell', 'none'],
  },
];

let latestFilters: ExerciseFilters = EMPTY_FILTERS;

/** Holds the filter state the way a screen does, so taps change what's shown. */
function Harness() {
  const [filters, setFilters] = useState<ExerciseFilters>(EMPTY_FILTERS);
  latestFilters = filters;
  return <ExerciseFilterControls exercises={exercises} filters={filters} onChange={setFilters} />;
}

const musclesButton = () => screen.getByRole('button', { name: 'Muscles' });
const equipmentButton = () => screen.getByRole('button', { name: 'Equipment' });

function shownOptionLabels(prefix: RegExp): string[] {
  return screen.getAllByLabelText(prefix).map((node) => node.props.accessibilityLabel as string);
}

describe('ExerciseFilterControls', () => {
  beforeEach(() => {
    latestFilters = EMPTY_FILTERS;
  });

  it('starts with both filter buttons reading "Any" and no filter options shown', async () => {
    await render(<Harness />);

    expect(within(musclesButton()).getByText('Any')).toBeOnTheScreen();
    expect(within(equipmentButton()).getByText('Any')).toBeOnTheScreen();
    expect(screen.queryByLabelText(/^Filter by /)).not.toBeOnTheScreen();
  });

  it('opens the muscle panel with a chip for every muscle group in the data', async () => {
    await render(<Harness />);

    await fireEvent.press(musclesButton());

    for (const name of ['Chest', 'Upper back', 'Lats', 'Biceps', 'Triceps', 'Forearms', 'Neck']) {
      expect(screen.getByLabelText(`Filter by ${name}`)).toBeOnTheScreen();
    }
    expect(screen.queryByLabelText(/^Filter by equipment: /)).not.toBeOnTheScreen();
  });

  it('shows only one panel at a time: opening equipment closes muscles', async () => {
    await render(<Harness />);

    await fireEvent.press(musclesButton());
    await fireEvent.press(equipmentButton());

    expect(screen.getByLabelText('Filter by equipment: Barbell')).toBeOnTheScreen();
    expect(screen.queryByLabelText('Filter by Chest')).not.toBeOnTheScreen();
  });

  it('closes the open panel when its own button is tapped again, keeping the selection', async () => {
    await render(<Harness />);

    await fireEvent.press(musclesButton());
    await fireEvent.press(screen.getByLabelText('Filter by Chest'));
    await fireEvent.press(musclesButton());

    expect(screen.queryByLabelText('Filter by Chest')).not.toBeOnTheScreen();
    expect(within(musclesButton()).getByText('Chest')).toBeOnTheScreen();
    expect([...latestFilters.muscleGroups]).toEqual(['chest']);
  });

  it('closes the open panel when Done is tapped, keeping the selection', async () => {
    await render(<Harness />);

    await fireEvent.press(equipmentButton());
    await fireEvent.press(screen.getByLabelText('Filter by equipment: Cable'));
    await fireEvent.press(screen.getByRole('button', { name: 'Close equipment filter' }));

    expect(screen.queryByLabelText('Filter by equipment: Cable')).not.toBeOnTheScreen();
    expect(within(equipmentButton()).getByText('Cable')).toBeOnTheScreen();
    expect([...latestFilters.equipment]).toEqual(['cable']);
  });

  it('summarizes the muscle selection in panel order: one name, two names, then first name plus the rest', async () => {
    await render(<Harness />);
    await fireEvent.press(musclesButton());

    await fireEvent.press(screen.getByLabelText('Filter by Lats'));
    expect(within(musclesButton()).getByText('Lats')).toBeOnTheScreen();

    // Tapped after Lats, but Chest comes first in the panel, so it leads.
    await fireEvent.press(screen.getByLabelText('Filter by Chest'));
    expect(within(musclesButton()).getByText('Chest, Lats')).toBeOnTheScreen();

    await fireEvent.press(screen.getByLabelText('Filter by Biceps'));
    expect(within(musclesButton()).getByText('Chest +2')).toBeOnTheScreen();

    await fireEvent.press(screen.getByRole('button', { name: 'Close muscles filter' }));
    expect(within(musclesButton()).getByText('Chest +2')).toBeOnTheScreen();
  });

  it('marks a filter button selected only while its filter has a selection', async () => {
    await render(<Harness />);

    expect(musclesButton()).not.toBeSelected();

    await fireEvent.press(musclesButton());
    await fireEvent.press(screen.getByLabelText('Filter by Chest'));

    expect(musclesButton()).toBeSelected();
    expect(equipmentButton()).not.toBeSelected();
  });

  it('shows Clear only while the open filter has a selection, and Clear deselects all of it', async () => {
    await render(<Harness />);
    await fireEvent.press(musclesButton());

    expect(screen.queryByRole('button', { name: 'Clear muscles filter' })).not.toBeOnTheScreen();

    await fireEvent.press(screen.getByLabelText('Filter by Chest'));
    await fireEvent.press(screen.getByLabelText('Filter by Lats'));
    await fireEvent.press(screen.getByRole('button', { name: 'Clear muscles filter' }));

    expect(latestFilters.muscleGroups.size).toBe(0);
    expect(within(musclesButton()).getByText('Any')).toBeOnTheScreen();
    expect(screen.getByLabelText('Filter by Chest')).not.toBeSelected();
    expect(screen.queryByRole('button', { name: 'Clear muscles filter' })).not.toBeOnTheScreen();
  });

  it('clearing one filter leaves the other filter and the search untouched', async () => {
    await render(<Harness />);

    await fireEvent.changeText(screen.getByPlaceholderText('Search exercises'), 'row');
    await fireEvent.press(equipmentButton());
    await fireEvent.press(screen.getByLabelText('Filter by equipment: Cable'));
    await fireEvent.press(musclesButton());
    await fireEvent.press(screen.getByLabelText('Filter by Chest'));
    await fireEvent.press(screen.getByRole('button', { name: 'Clear muscles filter' }));

    expect([...latestFilters.equipment]).toEqual(['cable']);
    expect(latestFilters.searchQuery).toBe('row');
  });

  it('lists muscle groups in the Set counts order, with groups outside it last', async () => {
    await render(<Harness />);

    await fireEvent.press(musclesButton());

    expect(shownOptionLabels(/^Filter by (?!equipment)/)).toEqual([
      'Filter by Chest',
      'Filter by Upper back',
      'Filter by Lats',
      'Filter by Biceps',
      'Filter by Triceps',
      'Filter by Forearms',
      'Filter by Neck',
    ]);
  });

  it('lists equipment alphabetically by readable name', async () => {
    await render(<Harness />);

    await fireEvent.press(equipmentButton());

    expect(shownOptionLabels(/^Filter by equipment: /)).toEqual([
      'Filter by equipment: Barbell',
      'Filter by equipment: Cable',
      'Filter by equipment: Dumbbell',
      'Filter by equipment: No equipment',
      'Filter by equipment: Smith machine',
    ]);
  });

  it('shows the "Secondary matches first" toggle with the panel closed while exactly one muscle group is selected', async () => {
    await render(<Harness />);

    await fireEvent.press(musclesButton());
    await fireEvent.press(screen.getByLabelText('Filter by Chest'));
    await fireEvent.press(musclesButton());

    expect(screen.getByLabelText('Secondary matches first')).toBeOnTheScreen();

    await fireEvent.press(musclesButton());
    await fireEvent.press(screen.getByLabelText('Filter by Lats'));

    expect(screen.queryByLabelText('Secondary matches first')).not.toBeOnTheScreen();
  });
});
