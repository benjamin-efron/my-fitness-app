import { fireEvent, render, screen, within } from '@testing-library/react-native';

import { coverageRows } from './coverage';
import { CoverageSheet } from './CoverageSheet';
import type { MuscleGroup } from './tiers';
import type { Exercise } from '@/data/exercises';

function exercise(id: string, name: string, primaryMuscles: string[], secondaryMuscles: string[] = []): Exercise {
  return { id, name, primaryMuscles, secondaryMuscles, equipment: [] };
}

const benchPress = exercise('bench', 'Bench Press', ['chest'], ['triceps', 'shoulders']);
const pushUp = exercise('push-up', 'Push-Up', ['chest'], ['triceps']);
const dip = exercise('dip', 'Dip', ['triceps'], ['chest']);
const curl = exercise('curl', 'Curl', ['biceps']);

const allExercises = [benchPress, pushUp, dip, curl];

async function renderSheet(
  calibratedIds: string[],
  { onClose = () => {}, onShowGroup = () => {} }: { onClose?: () => void; onShowGroup?: (group: MuscleGroup) => void } = {}
) {
  await render(
    <CoverageSheet
      visible
      onClose={onClose}
      rows={coverageRows(new Set(calibratedIds), allExercises)}
      onShowGroup={onShowGroup}
    />
  );
}

/** The texts in a row, top to bottom. */
function rowTexts(muscleGroup: string) {
  return within(screen.getByTestId(`coverage-row-${muscleGroup}`))
    .getAllByText(/./)
    .map((element) => element.props.children);
}

describe('CoverageSheet', () => {
  it('shows nothing while closed', async () => {
    await render(<CoverageSheet visible={false} onClose={() => {}} rows={coverageRows(new Set(), [])} onShowGroup={() => {}} />);

    expect(screen.queryAllByTestId(/^coverage-row-/)).toHaveLength(0);
    expect(screen.queryByRole('button', { name: 'Done' })).not.toBeOnTheScreen();
  });

  it('slides up as a page sheet with a heading and every muscle group, missing ones first', async () => {
    await renderSheet(['bench', 'push-up', 'dip', 'curl']);

    const sheet = screen.getByTestId('calibration-coverage');
    expect(sheet.props.presentationStyle).toBe('pageSheet');
    expect(sheet.props.animationType).toBe('slide');
    expect(screen.getByText('Muscle group coverage')).toBeOnTheScreen();
    expect(screen.getAllByTestId(/^coverage-row-/).map((row) => row.props.testID)).toEqual([
      'coverage-row-calves',
      'coverage-row-core',
      'coverage-row-forearms',
      'coverage-row-glutes',
      'coverage-row-hamstrings',
      'coverage-row-lats',
      'coverage-row-quads',
      'coverage-row-upper_back',
      'coverage-row-shoulders',
      'coverage-row-biceps',
      'coverage-row-triceps',
      'coverage-row-chest',
    ]);
  });

  it('lists a group\'s direct exercises, then its indirect ones marked "indirect"', async () => {
    await renderSheet(['bench', 'push-up', 'dip']);

    expect(rowTexts('chest')).toEqual(['Chest', 'Covered', 'Bench Press', 'Push-Up', 'Dip · indirect', 'Show exercises']);
    expect(rowTexts('triceps')).toEqual([
      'Triceps',
      'Covered',
      'Dip',
      'Bench Press · indirect',
      'Push-Up · indirect',
      'Show exercises',
    ]);
  });

  it('marks a group worked only indirectly as not covered', async () => {
    await renderSheet(['bench']);

    expect(rowTexts('shoulders')).toEqual(['Shoulders', 'Not covered', 'Bench Press · indirect', 'Show exercises']);
  });

  it('says when no calibrated exercise works a group, using its readable name', async () => {
    await renderSheet(['bench']);

    expect(rowTexts('upper_back')).toEqual([
      'Upper back',
      'Not covered',
      'No calibrated exercise works this yet.',
      'Show exercises',
    ]);
  });

  it('calls onClose when Done is tapped', async () => {
    const onClose = jest.fn();
    await renderSheet([], { onClose });

    await fireEvent.press(screen.getByRole('button', { name: 'Done' }));

    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('calls onClose when the sheet is swiped down', async () => {
    const onClose = jest.fn();
    await renderSheet([], { onClose });

    // A swipe down on an iOS page sheet reaches the app as the modal's request to close.
    await fireEvent(screen.getByTestId('calibration-coverage'), 'requestClose');

    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("calls back with the group when a group's show exercises button is tapped", async () => {
    const onShowGroup = jest.fn();
    await renderSheet(['bench'], { onShowGroup });

    await fireEvent.press(screen.getByRole('button', { name: 'Show Upper back exercises' }));

    expect(onShowGroup).toHaveBeenCalledTimes(1);
    expect(onShowGroup).toHaveBeenCalledWith('upper_back');
  });
});
