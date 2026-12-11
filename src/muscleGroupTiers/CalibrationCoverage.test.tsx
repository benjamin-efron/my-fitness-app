import { fireEvent, render, screen, within } from '@testing-library/react-native';
import { Keyboard } from 'react-native';

import { CalibrationCoverage } from './CalibrationCoverage';
import { MUSCLE_GROUPS } from './tiers';
import type { MuscleGroup } from './tiers';
import type { Exercise } from '@/data/exercises';

function exercise(id: string, name: string, primaryMuscles: string[], secondaryMuscles: string[] = []): Exercise {
  return { id, name, primaryMuscles, secondaryMuscles, equipment: [] };
}

const benchPress = exercise('bench', 'Bench Press', ['chest'], ['triceps', 'shoulders']);

/** One exercise per muscle group, working only that group, so any set of groups can be covered. */
const oneForEachGroup = MUSCLE_GROUPS.map((group) => exercise(`only-${group}`, `Only ${group}`, [group]));

function onlyIdsExcept(...groups: MuscleGroup[]): ReadonlySet<string> {
  return new Set(MUSCLE_GROUPS.filter((group) => !groups.includes(group)).map((group) => `only-${group}`));
}

async function renderCoverage(
  calibratedIds: ReadonlySet<string>,
  exercises: Exercise[],
  onShowGroup: (group: MuscleGroup) => void = () => {}
) {
  await render(<CalibrationCoverage calibratedIds={calibratedIds} exercises={exercises} onShowGroup={onShowGroup} />);
}

function summaryButton() {
  return screen.getByRole('button', { name: 'Show muscle group coverage' });
}

describe('CalibrationCoverage', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('counts the covered groups and names the missing ones, worst first, with the sheet closed', async () => {
    // Calves and forearms have nothing; shoulders only gets Bench Press indirectly.
    await renderCoverage(new Set([...onlyIdsExcept('calves', 'forearms', 'shoulders'), 'bench']), [
      ...oneForEachGroup,
      benchPress,
    ]);

    const button = summaryButton();
    expect(within(button).getByText('9 of 12 muscle groups covered')).toBeOnTheScreen();
    expect(within(button).getByText('Missing: Calves, Forearms, Shoulders')).toBeOnTheScreen();
    expect(screen.queryAllByTestId(/^coverage-row-/)).toHaveLength(0);
  });

  it('names the one missing group when only one is missing, using its readable name', async () => {
    await renderCoverage(onlyIdsExcept('upper_back'), oneForEachGroup);

    expect(within(summaryButton()).getByText('11 of 12 muscle groups covered')).toBeOnTheScreen();
    expect(within(summaryButton()).getByText('Missing: Upper back')).toBeOnTheScreen();
  });

  it('says every group is covered when none is missing, naming none', async () => {
    await renderCoverage(onlyIdsExcept(), oneForEachGroup);

    expect(within(summaryButton()).getByText('All 12 muscle groups covered')).toBeOnTheScreen();
    expect(within(summaryButton()).queryByText(/^Missing/)).not.toBeOnTheScreen();
  });

  it('asks for a first calibration instead of naming all 12 groups when nothing is covered', async () => {
    await renderCoverage(new Set(), oneForEachGroup);

    expect(within(summaryButton()).getByText('0 of 12 muscle groups covered')).toBeOnTheScreen();
    expect(within(summaryButton()).getByText('Calibrate an exercise to start covering them.')).toBeOnTheScreen();
    expect(within(summaryButton()).queryByText(/^Missing/)).not.toBeOnTheScreen();
  });

  it('opens the coverage sheet with a row for each muscle group when tapped, closing the keyboard', async () => {
    const dismiss = jest.spyOn(Keyboard, 'dismiss');
    await renderCoverage(new Set(['bench']), [benchPress]);

    await fireEvent.press(summaryButton());

    expect(screen.getAllByTestId(/^coverage-row-/)).toHaveLength(12);
    expect(within(screen.getByTestId('coverage-row-chest')).getByText('Bench Press')).toBeOnTheScreen();
    expect(dismiss).toHaveBeenCalled();
  });

  it('closes the sheet when Done is tapped, leaving the summary in place', async () => {
    await renderCoverage(new Set(['bench']), [benchPress]);
    await fireEvent.press(summaryButton());

    await fireEvent.press(screen.getByRole('button', { name: 'Done' }));

    expect(screen.queryAllByTestId(/^coverage-row-/)).toHaveLength(0);
    expect(summaryButton()).toBeOnTheScreen();
  });

  it('closes the sheet when it is swiped down', async () => {
    await renderCoverage(new Set(['bench']), [benchPress]);
    await fireEvent.press(summaryButton());

    // A swipe down on an iOS page sheet reaches the app as the modal's request to close.
    await fireEvent(screen.getByTestId('calibration-coverage'), 'requestClose');

    expect(screen.queryAllByTestId(/^coverage-row-/)).toHaveLength(0);
  });

  it("closes the sheet and calls back with the group when a group's show exercises button is tapped", async () => {
    const onShowGroup = jest.fn();
    await renderCoverage(new Set(['bench']), [benchPress], onShowGroup);
    await fireEvent.press(summaryButton());

    await fireEvent.press(screen.getByRole('button', { name: 'Show Calves exercises' }));

    expect(onShowGroup).toHaveBeenCalledWith('calves');
    expect(screen.queryAllByTestId(/^coverage-row-/)).toHaveLength(0);
  });
});
