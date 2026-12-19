import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';

import { expect, test, type Page } from '@playwright/test';

import {
  coverageSampleData,
  debugSampleData,
  gymSampleData,
  historyNow,
  historySampleData,
  sampleData,
  splitSampleData,
  weekSampleData,
  workoutSampleData,
} from './sample-data';

/**
 * Takes a picture of each screen below. Add an entry for any new screen or
 * state worth seeing, and keep existing names the same: pull requests compare
 * pictures by name against main.
 */

type Screen = {
  name: string;
  path: string;
  /** Saved data to start with. Defaults to none, as if the app was just installed. */
  data?: Record<string, unknown>;
  /** The time the browser's clock reads, as ISO 8601, for screens that show dates. Defaults to the real time. */
  now?: string;
  /** Gets to the right place, and checks it arrived. */
  steps: (page: Page) => Promise<void>;
};

/** Waits until the workout page takes taps again: it ignores any right after the buttons move, as in a double tap. */
const settle = (page: Page) => page.waitForTimeout(700);

const screens: Screen[] = [
  {
    name: 'home',
    path: '/',
    steps: async (page) => {
      await expect(page.getByText('Start workout')).toBeVisible();
      await expect(page.getByText('Program', { exact: true })).toBeVisible();
      await expect(page.getByText('My Gym', { exact: true })).toBeVisible();
      await expect(page.getByText('Debug tools', { exact: true })).toBeVisible();
    },
  },
  {
    name: 'home-next-day',
    path: '/',
    data: historySampleData,
    now: historyNow,
    steps: (page) => expect(page.getByText('Day 3 is next')).toBeVisible(),
  },
  {
    name: 'home-workout-in-progress',
    path: '/',
    data: workoutSampleData,
    steps: (page) => expect(page.getByText('Day 1 in progress')).toBeVisible(),
  },
  {
    name: 'calibrate-list',
    path: '/calibrate',
    steps: (page) => expect(page.getByTestId(/^exercise-card-/).first()).toBeVisible(),
  },
  {
    name: 'calibrate-list-search',
    path: '/calibrate',
    data: sampleData,
    steps: async (page) => {
      await page.getByPlaceholder('Search exercises').fill('Barbell Bench Press');
      await expect(page.getByText('Calibrated', { exact: true }).first()).toBeVisible();
    },
  },
  {
    name: 'calibrate-list-muscle-filter',
    path: '/calibrate',
    steps: async (page) => {
      await page.getByRole('button', { name: 'Muscles', exact: true }).click();
      await page.getByRole('button', { name: 'Filter by Chest' }).click();
      await page.getByRole('button', { name: 'Filter by Triceps' }).click();
      await expect(page.getByRole('button', { name: 'Clear muscles filter' })).toBeVisible();
    },
  },
  {
    name: 'calibrate-list-filters-closed',
    path: '/calibrate',
    steps: async (page) => {
      await page.getByRole('button', { name: 'Muscles', exact: true }).click();
      await page.getByRole('button', { name: 'Filter by Glutes' }).click();
      await page.getByRole('button', { name: 'Equipment', exact: true }).click();
      await page.getByRole('button', { name: 'Filter by equipment: Dumbbell' }).click();
      await page.getByRole('button', { name: 'Done', exact: true }).click();
      await expect(page.getByText('Secondary matches first')).toBeVisible();
    },
  },
  {
    name: 'calibrate-form',
    path: '/calibrate',
    data: sampleData,
    steps: async (page) => {
      await page.getByPlaceholder('Search exercises').fill('Barbell Bench Press');
      await page.getByTestId('exercise-card-barbell_bench_press').click();
      await expect(page.getByLabel('Reps completed')).toHaveValue('12');
    },
  },
  {
    name: 'calibrate-coverage',
    path: '/calibrate',
    data: coverageSampleData,
    steps: async (page) => {
      await expect(page.getByText('7 of 12 muscle groups covered')).toBeVisible();
      await page.getByRole('button', { name: 'Show muscle group coverage' }).click();
      await expect(page.getByRole('button', { name: 'Done', exact: true })).toBeVisible();
      await expect(page.getByTestId('coverage-row-calves')).toBeVisible();
    },
  },
  {
    name: 'calibrate-coverage-filter',
    path: '/calibrate',
    data: coverageSampleData,
    steps: async (page) => {
      await expect(page.getByText('7 of 12 muscle groups covered')).toBeVisible();
      await page.getByRole('button', { name: 'Show muscle group coverage' }).click();
      await page.getByRole('button', { name: 'Show Calves exercises' }).click();
      await expect(page.getByTestId('coverage-row-calves')).toBeHidden();
      await expect(page.getByRole('button', { name: 'Muscles', exact: true })).toContainText('Calves');
      await expect(page.getByTestId(/^exercise-card-/).first()).toBeVisible();
    },
  },
  {
    name: 'program-empty',
    path: '/program',
    steps: (page) => expect(page.getByText('No exercises yet.')).toBeVisible(),
  },
  {
    name: 'program-groups',
    path: '/program',
    data: sampleData,
    steps: async (page) => {
      await page.getByRole('button', { name: 'Muscle groups', exact: true }).click();
      await expect(page.getByTestId('group-row-calves')).toContainText('No sets yet');
    },
  },
  {
    name: 'program-group',
    path: '/program',
    data: sampleData,
    steps: async (page) => {
      await page.getByRole('button', { name: 'Muscle groups', exact: true }).click();
      await page.getByTestId('group-row-chest').click();
      await expect(page.getByRole('button', { name: /^Barbell Bench Press/ })).toBeVisible();
    },
  },
  {
    name: 'program-group-empty',
    path: '/program',
    data: sampleData,
    steps: async (page) => {
      await page.getByRole('button', { name: 'Muscle groups', exact: true }).click();
      await page.getByTestId('group-row-calves').click();
      await expect(page.getByText('Nothing in your program works this yet.')).toBeVisible();
    },
  },
  {
    name: 'program-exercises',
    path: '/program',
    data: splitSampleData,
    steps: async (page) => {
      await expect(page.getByText('2 of 3 weekly sets placed · 1 left to place')).toBeVisible();
    },
  },
  {
    name: 'program-target',
    path: '/program',
    data: sampleData,
    steps: async (page) => {
      await page.getByRole('button', { name: /^Barbell Bench Press/ }).click();
      await page.getByRole('button', { name: 'One more set a week' }).click();
      await page.getByRole('button', { name: 'One more set a week' }).click();
      await expect(page.getByTestId('weekly-sets')).toHaveText('8');
    },
  },
  {
    name: 'program-target-preview',
    path: '/program',
    data: sampleData,
    steps: async (page) => {
      await page.getByRole('button', { name: 'Muscle groups', exact: true }).click();
      await page.getByTestId('group-row-calves').click();
      await page.getByRole('button', { name: 'Add an exercise' }).click();
      await page.getByTestId(/^exercise-card-/).first().click();
      await page.getByRole('button', { name: 'One more set a week' }).click();
      await expect(page.getByTestId('effect-row-calves')).toContainText('No tier yet → Maintain');
    },
  },
  {
    name: 'program-tiers',
    path: '/program',
    data: sampleData,
    steps: async (page) => {
      await page.getByRole('button', { name: 'Muscle groups', exact: true }).click();
      await page.getByRole('button', { name: 'About tiers' }).click();
      await expect(page.getByText('What tiers mean')).toBeVisible();
      // The sheet slides up, so wait for it to settle.
      await page.waitForTimeout(500);
    },
  },
  {
    name: 'program-undo',
    path: '/program',
    data: sampleData,
    steps: async (page) => {
      await page.getByRole('button', { name: /^Pull-Up/ }).click();
      await page.getByRole('button', { name: 'Remove from program' }).click();
      await expect(page.getByRole('button', { name: 'Undo' })).toBeVisible();
    },
  },
  {
    name: 'program-warmups',
    path: '/program/warmups',
    data: sampleData,
    steps: (page) => expect(page.getByText('Shoulder Pass-Throughs')).toBeVisible(),
  },
  {
    name: 'program-picker',
    path: '/program/pick',
    data: sampleData,
    steps: (page) => expect(page.getByTestId(/^exercise-card-/).first()).toBeVisible(),
  },
  {
    name: 'program-picker-group',
    path: '/program',
    data: sampleData,
    steps: async (page) => {
      await page.getByRole('button', { name: 'Muscle groups', exact: true }).click();
      await page.getByTestId('group-row-calves').click();
      await page.getByRole('button', { name: 'Add an exercise' }).click();
      await expect(page.getByRole('button', { name: 'Muscles', exact: true })).toContainText('Calves');
    },
  },
  {
    name: 'program-picker-search',
    path: '/program/pick',
    data: sampleData,
    steps: async (page) => {
      await page.getByPlaceholder('Search exercises').fill('Barbell Back Squat');
      await expect(page.getByText('In program').first()).toBeVisible();
    },
  },
  {
    name: 'program-picker-equipment-filter',
    path: '/program/pick',
    data: sampleData,
    steps: async (page) => {
      await page.getByRole('button', { name: 'Equipment', exact: true }).click();
      await page.getByRole('button', { name: 'Filter by equipment: Barbell' }).click();
      await expect(page.getByRole('button', { name: 'Done', exact: true })).toBeVisible();
    },
  },
  {
    name: 'program-days-new',
    path: '/workout',
    data: sampleData,
    steps: async (page) => {
      await page.getByRole('button', { name: 'Plan days' }).click();
      await expect(page.getByRole('button', { name: 'Day 3', exact: true })).toBeVisible();
    },
  },
  {
    name: 'program-days-placing',
    path: '/program',
    data: splitSampleData,
    steps: async (page) => {
      await page.getByRole('button', { name: 'Days', exact: true }).click();
      await page.getByRole('button', { name: 'Day 2', exact: true }).click();
      await page.getByRole('button', { name: 'One more set of Romanian Deadlift on Day 2' }).click();
      await page.getByRole('button', { name: 'One more set of Romanian Deadlift on Day 2' }).click();
      await expect(page.getByRole('button', { name: "Make Romanian Deadlift's weekly target 4" })).toBeVisible();
    },
  },
  {
    name: 'workout-no-program',
    path: '/workout',
    steps: (page) => expect(page.getByRole('button', { name: 'Program', exact: true })).toBeVisible(),
  },
  {
    name: 'workout-not-split',
    path: '/workout',
    data: sampleData,
    steps: (page) => expect(page.getByRole('button', { name: 'Plan days' })).toBeVisible(),
  },
  {
    name: 'workout-pick-day',
    path: '/workout',
    data: splitSampleData,
    steps: (page) => expect(page.getByRole('button', { name: 'Start Day 3' })).toBeVisible(),
  },
  {
    name: 'workout-logging',
    path: '/workout',
    data: splitSampleData,
    steps: async (page) => {
      await page.getByRole('button', { name: 'Start Day 1' }).click();
      for (const set of [1, 2, 3]) {
        await page.getByRole('button', { name: `Complete set ${set} of Barbell Bench Press` }).click();
        await settle(page);
      }
      await expect(page.getByRole('button', { name: 'Complete set 1 of Barbell Back Squat' })).toBeVisible();
    },
  },
  {
    name: 'workout-set-cards',
    path: '/workout',
    data: splitSampleData,
    steps: async (page) => {
      await page.getByRole('button', { name: 'Start Day 1' }).click();
      await page.getByRole('button', { name: 'Complete set 1 of Barbell Bench Press' }).click();
      await expect(page.getByRole('button', { name: 'Change set 1 of Barbell Bench Press, 9 × 135 lbs' })).toBeVisible();
      await expect(page.getByRole('button', { name: 'Complete set 2 of Barbell Bench Press' })).toBeVisible();
    },
  },
  {
    name: 'workout-change-set',
    path: '/workout',
    data: workoutSampleData,
    steps: async (page) => {
      await page.getByRole('button', { name: 'Change set 1 of Barbell Back Squat' }).click();
      await settle(page);
      await page.getByRole('button', { name: '9 reps for Barbell Back Squat set 1' }).click();
      await expect(page.getByRole('button', { name: 'Mark set 1 of Barbell Back Squat not done' })).toBeVisible();
    },
  },
  {
    name: 'workout-type-weight',
    path: '/workout',
    data: splitSampleData,
    steps: async (page) => {
      await page.getByRole('button', { name: 'Start Day 1' }).click();
      await page.getByRole('button', { name: 'Type weight for Barbell Bench Press set 1' }).click();
      await expect(page.getByLabel('Weight for Barbell Bench Press set 1', { exact: true })).toHaveValue('135');
    },
  },
  {
    name: 'workout-typed-not-valid',
    path: '/workout',
    data: splitSampleData,
    steps: async (page) => {
      await page.getByRole('button', { name: 'Start Day 1' }).click();
      await page.getByRole('button', { name: 'Type weight for Barbell Bench Press set 1' }).click();
      await page.getByLabel('Weight for Barbell Bench Press set 1', { exact: true }).fill('heavy');
      await page.getByRole('button', { name: 'Complete set 1 of Barbell Bench Press' }).click();
      await expect(page.getByText('Type a weight of 0 or more, or leave it empty for no weight.')).toBeVisible();
    },
  },
  {
    name: 'workout-resumed',
    path: '/workout',
    data: workoutSampleData,
    steps: async (page) => {
      await expect(page.getByTestId('workout-progress')).toHaveText('4 of 6 sets · 1 of 2 exercises done');
      await expect(page.getByRole('button', { name: 'Complete set 2 of Barbell Back Squat' })).toBeVisible();
    },
  },
  {
    name: 'workout-all-done',
    path: '/workout',
    data: workoutSampleData,
    steps: async (page) => {
      await page.getByRole('button', { name: 'Complete set 2 of Barbell Back Squat' }).click();
      await settle(page);
      await page.getByRole('button', { name: 'Complete set 3 of Barbell Back Squat' }).click();
      await expect(page.getByText("That's every exercise done.")).toBeVisible();
    },
  },
  {
    name: 'workout-discard-question',
    path: '/workout',
    data: workoutSampleData,
    steps: async (page) => {
      await page.getByRole('button', { name: 'Discard workout' }).click();
      await expect(page.getByRole('button', { name: 'Discard', exact: true })).toBeVisible();
      await page.getByRole('button', { name: 'Discard', exact: true }).scrollIntoViewIfNeeded();
    },
  },
  {
    name: 'workout-saved',
    path: '/workout',
    data: workoutSampleData,
    steps: async (page) => {
      await page.getByRole('button', { name: 'Finish workout' }).click();
      await expect(page.getByText('Workout saved')).toBeVisible();
    },
  },
  {
    name: 'history-empty',
    path: '/history',
    steps: async (page) => {
      await expect(page.getByText('No workouts yet. Finished workouts show up here.')).toBeVisible();
      await expect(page.getByRole('button', { name: 'Start workout' })).toBeVisible();
    },
  },
  {
    name: 'history',
    path: '/history',
    data: historySampleData,
    now: historyNow,
    steps: async (page) => {
      await expect(page.getByText('2 workouts this week')).toBeVisible();
      await expect(page.getByText('December 2026')).toBeVisible();
      await expect(page.getByText('Wednesday, Dec 9', { exact: true })).toBeVisible();
    },
  },
  {
    name: 'history-earlier-month',
    path: '/history',
    data: historySampleData,
    now: historyNow,
    steps: async (page) => {
      await page.getByRole('button', { name: 'Previous month' }).click();
      await page.getByRole('button', { name: 'Tuesday, Nov 17: worked out' }).click();
      await expect(page.getByText('November 2026')).toBeVisible();
      await expect(page.getByText('Skipped')).toBeVisible();
    },
  },
  {
    name: 'gym-new',
    path: '/gym',
    steps: async (page) => {
      await expect(page.getByText('Not set up yet, so exercise lists show every exercise.')).toBeVisible();
      await expect(page.getByText('Always included: Bodyweight, No equipment')).toBeVisible();
      await expect(page.getByRole('checkbox', { name: 'Machine', exact: true })).not.toBeChecked();
    },
  },
  {
    name: 'gym-ticking',
    path: '/gym',
    steps: async (page) => {
      await page.getByRole('checkbox', { name: 'Dumbbell', exact: true }).click();
      await page.getByRole('checkbox', { name: 'Kettlebell', exact: true }).click();
      await expect(page.getByRole('checkbox', { name: 'Kettlebell', exact: true })).toBeChecked();
      await expect(page.getByRole('button', { name: 'Clear all', exact: true })).toBeVisible();
    },
  },
  {
    name: 'gym-description',
    path: '/gym',
    steps: async (page) => {
      await page.getByRole('button', { name: 'About Smith machine', exact: true }).click();
      await expect(page.getByText(/only moves straight up and down/)).toBeVisible();
      await expect(page.getByRole('checkbox', { name: 'Smith machine', exact: true })).not.toBeChecked();
    },
  },
  {
    name: 'gym-saved',
    path: '/gym',
    data: gymSampleData,
    steps: async (page) => {
      await expect(page.getByRole('checkbox', { name: 'Dumbbell', exact: true })).toBeChecked();
      await expect(page.getByRole('checkbox', { name: 'Machine', exact: true })).toBeChecked();
      await expect(page.getByRole('checkbox', { name: 'Smith machine', exact: true })).not.toBeChecked();
      await expect(page.getByText('Not set up yet, so exercise lists show every exercise.')).toBeHidden();
    },
  },
  {
    name: 'calibrate-list-my-gym',
    path: '/calibrate',
    data: gymSampleData,
    steps: async (page) => {
      await expect(page.getByText('My gym only', { exact: true })).toBeVisible();
      await page.getByPlaceholder('Search exercises').fill('Bench Press');
      await expect(page.getByTestId('exercise-card-dumbbell_bench_press')).toBeVisible();
      await expect(page.getByTestId('exercise-card-barbell_bench_press')).toBeHidden();
    },
  },
  {
    name: 'program-picker-my-gym',
    path: '/program/pick',
    data: gymSampleData,
    steps: async (page) => {
      await expect(page.getByText('My gym only', { exact: true })).toBeVisible();
      await expect(page.getByTestId(/^exercise-card-/).first()).toBeVisible();
    },
  },
  {
    name: 'week-choose',
    path: '/week',
    data: weekSampleData,
    now: historyNow,
    steps: async (page) => {
      await expect(page.getByRole('button', { name: 'Light week', exact: true })).toBeVisible();
      await expect(page.getByRole('button', { name: 'Big week', exact: true })).toBeVisible();
      await expect(page.getByText('Change this week only.', { exact: false })).toBeVisible();
    },
  },
  {
    name: 'week-light',
    path: '/week',
    data: weekSampleData,
    now: historyNow,
    steps: async (page) => {
      await page.getByRole('button', { name: 'Light week', exact: true }).click();
      await expect(page.getByText('17 sets in 2 sessions, down from 18.')).toBeVisible();
      await expect(page.getByTestId('week-day-2')).toContainText('Romanian Deadlift · 3 sets');
      await page.getByTestId('week-day-1').scrollIntoViewIfNeeded();
    },
  },
  {
    name: 'week-big',
    path: '/week',
    data: weekSampleData,
    now: historyNow,
    steps: async (page) => {
      await page.getByRole('button', { name: 'Big week', exact: true }).click();
      await expect(page.getByTestId('push-row-chest')).toContainText('Tier 4 now');
      await page.getByRole('checkbox', { name: 'Lats', exact: true }).click();
      await page.getByRole('checkbox', { name: 'Hamstrings', exact: true }).click();
      await expect(page.getByRole('checkbox', { name: 'Hamstrings', exact: true })).toBeChecked();
      await expect(page.getByText('3 extra sets this week.')).toBeVisible();
      await expect(page.getByTestId('week-day-2')).toContainText('Pull-Up · 6 sets · +2');
      await page.getByTestId('week-day-2').scrollIntoViewIfNeeded();
    },
  },
  {
    name: 'workout-pick-light-week',
    path: '/week',
    data: weekSampleData,
    now: historyNow,
    steps: async (page) => {
      await page.getByRole('button', { name: 'Light week', exact: true }).click();
      await page.getByRole('button', { name: 'Use this light week', exact: true }).click();
      await page.getByText('Start workout', { exact: true }).click();
      await expect(page.getByTestId('pick-day-week')).toHaveText('Light week: 2 sessions');
      await expect(page.getByRole('button', { name: 'Start Day 2' })).toBeVisible();
      await expect(page.getByRole('button', { name: 'Start Day 3' })).toBeHidden();
    },
  },
  {
    name: 'debug',
    path: '/',
    data: debugSampleData,
    now: historyNow,
    steps: async (page) => {
      await page.getByText('Debug tools', { exact: true }).click();
      await expect(page.getByText('4 exercises calibrated')).toBeVisible();
      await expect(page.getByText('9 finished workouts')).toBeVisible();
      await expect(page.getByText('Day 1, not finished')).toBeVisible();
      await expect(page.getByRole('button', { name: 'Clear This week' })).toBeDisabled();
    },
  },
  {
    name: 'debug-asking',
    path: '/debug',
    data: debugSampleData,
    now: historyNow,
    steps: async (page) => {
      await expect(page.getByText('4 exercises calibrated')).toBeVisible();
      await page.getByRole('button', { name: 'Clear Calibration' }).click();
      await expect(page.getByText("Clear every calibration? This can't be undone.")).toBeVisible();
      await expect(page.getByRole('button', { name: 'Yes, clear' })).toBeVisible();
    },
  },
  {
    name: 'debug-cleared',
    path: '/debug',
    data: debugSampleData,
    now: historyNow,
    steps: async (page) => {
      await expect(page.getByText('4 exercises calibrated')).toBeVisible();
      await page.getByRole('button', { name: 'Clear Calibration' }).click();
      await page.getByRole('button', { name: 'Yes, clear' }).click();
      await expect(page.getByText('Cleared every calibration.')).toBeVisible();
      await expect(page.getByTestId('debug-row-Calibration')).toContainText('Nothing saved');
      await expect(page.getByTestId('debug-row-Program')).toContainText('4 exercises on 3 days');
    },
  },
];

const folder = process.env.SCREENSHOT_DIR ?? 'screenshots';

function firstLines(error: unknown) {
  const message = error instanceof Error ? error.message : String(error);
  // eslint-disable-next-line no-control-regex
  const lines = message.replace(/\u001b\[[0-9;]*m/g, '').split('\n');
  return lines.filter((line) => line.trim()).slice(0, 8).join('\n');
}

for (const screen of screens) {
  test(screen.name, async ({ page }) => {
    const save = (file: string, contents: string) => writeFileSync(path.join(folder, file), contents);
    const photograph = (file: string) => page.screenshot({ path: path.join(folder, file), animations: 'disabled' });
    mkdirSync(folder, { recursive: true });

    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    page.on('console', (message) => message.type() === 'error' && errors.push(message.text()));

    await page.addInitScript((data) => {
      for (const [key, value] of Object.entries(data)) {
        localStorage.setItem(key, JSON.stringify(value));
      }
    }, screen.data ?? {});

    if (screen.now) {
      await page.clock.setFixedTime(screen.now);
    }

    try {
      await page.goto(screen.path);
      // A browser scrolls anything too tall. An iPhone only scrolls what the app says to, so do the same here.
      await page.addStyleTag({ content: 'html, body { overflow: clip; }' });
      await screen.steps(page);
      expect(errors, 'errors in the browser console').toEqual([]);
      await photograph(`${screen.name}.png`);
    } catch (error) {
      save(`${screen.name}.failed.txt`, firstLines(error));
      await photograph(`${screen.name}.failed.png`).catch(() => {});
      throw error;
    }
  });
}
