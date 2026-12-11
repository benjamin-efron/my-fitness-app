import { fireEvent, render, screen, within } from '@testing-library/react-native';
import { Keyboard } from 'react-native';

import { TappableTierSummary } from './TappableTierSummary';
import { computeMuscleGroupTiers } from './tiers';
import type { Exercise } from '@/data/exercises';
import type { ProgramExerciseTarget } from '@/data/programStorage';

const benchPress: Exercise = {
  id: 'bench',
  name: 'Bench Press',
  primaryMuscles: ['chest'],
  secondaryMuscles: ['triceps'],
  equipment: [],
};

const pool: ProgramExerciseTarget[] = [{ exerciseId: 'bench', weeklySets: 6, reps: null, weight: null, restSeconds: 90 }];

async function renderSummary() {
  await render(
    <TappableTierSummary tiers={computeMuscleGroupTiers(pool, [benchPress])} pool={pool} exercises={[benchPress]} />
  );
}

async function openDrillIn() {
  await fireEvent.press(screen.getByRole('button', { name: 'Show muscle group details' }));
}

describe('TappableTierSummary', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('shows the summary bars inside one button, with the drill-in closed', async () => {
    await renderSummary();

    const button = screen.getByRole('button', { name: 'Show muscle group details' });
    expect(within(button).getAllByTestId(/^tier-bar-/)).toHaveLength(12);
    expect(screen.queryAllByTestId(/^drill-in-row-/)).toHaveLength(0);
  });

  it('opens the drill-in with a row for each muscle group when the summary is tapped, closing the keyboard', async () => {
    const dismiss = jest.spyOn(Keyboard, 'dismiss');
    await renderSummary();

    await openDrillIn();

    expect(screen.getAllByTestId(/^drill-in-row-/)).toHaveLength(12);
    expect(within(screen.getByTestId('drill-in-row-chest')).getByText('Bench Press · 6 sets/wk')).toBeOnTheScreen();
    expect(dismiss).toHaveBeenCalled();
    // On iOS, a page sheet that slides up over the screen, which a swipe down closes.
    const sheet = screen.getByTestId('muscle-group-drill-in');
    expect(sheet.props.presentationStyle).toBe('pageSheet');
    expect(sheet.props.animationType).toBe('slide');
  });

  it('closes the drill-in when Done is tapped, leaving the summary in place', async () => {
    await renderSummary();
    await openDrillIn();

    await fireEvent.press(screen.getByRole('button', { name: 'Done' }));

    expect(screen.queryAllByTestId(/^drill-in-row-/)).toHaveLength(0);
    expect(screen.getByRole('button', { name: 'Show muscle group details' })).toBeOnTheScreen();
  });

  it('closes the drill-in when the sheet is swiped down', async () => {
    await renderSummary();
    await openDrillIn();

    // A swipe down on an iOS page sheet reaches the app as the modal's request to close.
    await fireEvent(screen.getByTestId('muscle-group-drill-in'), 'requestClose');

    expect(screen.queryAllByTestId(/^drill-in-row-/)).toHaveLength(0);
  });

  it('can be opened again after closing', async () => {
    await renderSummary();
    await openDrillIn();
    await fireEvent.press(screen.getByRole('button', { name: 'Done' }));

    await openDrillIn();

    expect(screen.getAllByTestId(/^drill-in-row-/)).toHaveLength(12);
  });

  it("uses a screen's own label, sheet title and line for a group nothing works", async () => {
    await render(
      <TappableTierSummary
        tiers={computeMuscleGroupTiers(pool, [benchPress])}
        pool={pool}
        exercises={[benchPress]}
        accessibilityLabel="Show muscle groups for the week of Dec 7"
        drillInTitle="Week of Dec 7"
        nothingText="Nothing you logged this week works this."
      />
    );
    expect(screen.queryByRole('button', { name: 'Show muscle group details' })).not.toBeOnTheScreen();

    await fireEvent.press(screen.getByRole('button', { name: 'Show muscle groups for the week of Dec 7' }));

    const sheet = within(screen.getByTestId('muscle-group-drill-in'));
    expect(sheet.getByText('Week of Dec 7')).toBeOnTheScreen();
    expect(sheet.queryByText('Muscle groups')).not.toBeOnTheScreen();
    expect(within(screen.getByTestId('drill-in-row-calves')).getByText('Nothing you logged this week works this.')).toBeOnTheScreen();
    expect(screen.queryByText('Nothing in your program works this yet.')).not.toBeOnTheScreen();
  });

  it('titles the sheet "Muscle groups" when the screen gives no title', async () => {
    await renderSummary();
    await openDrillIn();

    expect(within(screen.getByTestId('muscle-group-drill-in')).getByText('Muscle groups')).toBeOnTheScreen();
    expect(within(screen.getByTestId('drill-in-row-calves')).getByText('Nothing in your program works this yet.')).toBeOnTheScreen();
  });
});
